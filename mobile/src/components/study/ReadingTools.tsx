import React from 'react';
import { FlatList, Text, type ViewToken } from 'react-native';
import { useFontScale } from '@/contexts/FontScaleContext';
import { useTheme } from '@/theme/ThemeContext';
import type { GitaVerse } from '@/data/gita';
import { useGitaLanguage } from '@/data/gita/language';
import { meaningToken } from '@/utils/langType';
import { verseLinesByLang } from '@/utils/localize';
import { Action, ActionRow, Choices, Label, Panel, Sheet, useCopy } from './Panel';
import { readingFor } from './reading';
import { StudyNote } from './StudyNote';
import GitaVersePage from '../GitaVersePage';

type Props = {
  verses: readonly GitaVerse[];
  index: number;
  sourceId: string;
  chapter: number;
  book: string;
  close: () => void;
  flow: boolean;
  setFlow: (v: boolean) => void;
  focus: () => void;
};
export function ReadingTools({ verses, index, sourceId, chapter, book, close, flow, setFlow, focus }: Props) {
  const { scale, setScale } = useFontScale();
  const { lang, reading } = useGitaLanguage();
  const t = useCopy();
  const [note, setNote] = React.useState(false);
  const [copyStatus, setStatus] = React.useState<'copy' | 'copied' | 'failed'>('copy');
  const { colors, typography } = useTheme();
  const verse = verses[index];
  const ref = verse.scriptureRef ?? chapter + '.' + verse.number;
  const { meaning, actual, script } = readingFor(verse, lang, reading);
  const minutes = React.useMemo(() => {
    let chars = 0;
    for (let i = index; i < verses.length; i++) {
      const v = verses[i];
      const page = readingFor(v, lang, reading);
      chars += (page.script === 'en' ? v.transliteration : v.sanskrit).join(' ').length +
        page.meaning.length +
        (page.actual === 'en' ? v.commentaryEn : v.commentaryHi).join(' ').length;
    }
    return Math.max(1, Math.round(chars / 800));
  }, [verses, index, lang, reading]);
  async function copy() {
    try {
      const api = require('expo-clipboard') as typeof import('expo-clipboard');
      const lines = verseLinesByLang(script, verse.sanskrit, verse.transliteration, ref);
      const ok = await api.setStringAsync([...lines, book + ' ' + ref].join('\n'));
      setStatus(ok ? 'copied' : 'failed');
    } catch {
      setStatus('failed');
    }
  }
  return (
    <Sheet
      fullScreen={note}
      title={note ? t('private') : t('options')}
      close={close}
      footer={
        !note && (
          <Action testID="reader-focus" icon="fullscreen" primary onPress={focus}>
            {t('focus')}
          </Action>
        )
      }
    >
      {!note && (
        <Label centered muted>
          {book} {ref} · ≈ {minutes} {t('minutes')}
        </Label>
      )}
      {note ? (
        <StudyNote
          reference={book + ' · ' + ref}
          bookmark={{
            id: sourceId + ':' + chapter + ':' + index,
            chapter,
            sourceId,
            verseIndex: index,
            savedAt: Date.now(),
            previewHi: verse.sanskrit.slice(0, 2).join(' '),
            previewEn: verse.transliteration.slice(0, 2).join(' '),
          }}
          close={close}
        />
      ) : (
        <>
          <Choices
            items={['Aa  ' + t('standard'), 'Aa  ' + t('large')]}
            selected={scale === 'M' ? 0 : 1}
            choose={(i) => setScale(i ? 'L' : 'M')}
          />
          <Choices
            icons={['book', 'menu']}
            items={[t('paged'), t('flow')]}
            selected={flow ? 1 : 0}
            choose={(i) => setFlow(i === 1)}
          />
          <Panel selected>
            <Text numberOfLines={3} style={{ ...meaningToken(actual, typography), color: colors.ink }}>
              {meaning}
            </Text>
          </Panel>
          <ActionRow>
            <Action quiet icon="copy" onPress={() => void copy()}>
              {t(copyStatus)}
            </Action>
            <Action quiet icon="edit" testID="reader-note" onPress={() => setNote(true)}>
              {t('private')}
            </Action>
          </ActionRow>
        </>
      )}
    </Sheet>
  );
}

// Anchor at the current verse. Keep the data stable as viewability updates
// progress. Variable-height verses use a single virtualized scroll surface.
export function Continuous({
  verses,
  sourceId,
  index,
  width,
  change,
}: {
  verses: readonly GitaVerse[];
  sourceId: string;
  index: number;
  width: number;
  change: (index: number) => void;
}) {
  const start = React.useRef(index).current;
  const data = React.useMemo(() => verses.slice(start), [verses, start]);
  const config = React.useRef({ viewAreaCoveragePercentThreshold: 12 }).current;
  const visible = React.useCallback(
    ({ viewableItems }: { viewableItems: ViewToken[] }) => {
      const first = viewableItems[0]?.index;
      if (first != null) change(start + first);
    },
    [change, start],
  );
  return (
    <FlatList
      testID="continuous-verses"
      data={data}
      keyExtractor={(v) => v.id}
      initialNumToRender={2}
      maxToRenderPerBatch={3}
      windowSize={5}
      viewabilityConfig={config}
      onViewableItemsChanged={visible}
      renderItem={({ item }) => <GitaVersePage continuous width={width} verse={item} sourceId={sourceId} />}
    />
  );
}

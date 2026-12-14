import React from 'react';
import { TextInput } from 'react-native';
import { useBookmarks, type BookmarkRef } from '@/contexts/BookmarksContext';
import { useGitaLanguage } from '@/data/gita/language';
import { useTheme } from '@/theme/ThemeContext';
import { contentByLang } from '@/utils/localize';
import { Action, Label, Panel, useCopy } from './Panel';
import { localStore } from './localStore';

type Note = { text?: string; collection?: string; related?: string; opened?: number };
export const notes = localStore<Note>(
  '@vedansh/private-study-v1',
  (v) =>
    [v.text, v.collection, v.related].every((x) => x === undefined || typeof x === 'string') &&
    (v.opened === undefined || Number.isFinite(v.opened)),
);
export function StudyNote({
  bookmark,
  close,
  open,
}: {
  bookmark: BookmarkRef;
  close: () => void;
  open?: (bm: BookmarkRef) => void;
}) {
  const { value, failed } = notes.useData();
  const t = useCopy();
  if (!value) return <Label>{failed ? t('failed') : '…'}</Label>;
  return <Editor bookmark={bookmark} initial={value[bookmark.id]} close={close} open={open} />;
}
function Editor({
  bookmark,
  initial,
  close,
  open,
}: {
  bookmark: BookmarkRef;
  initial?: Note;
  close: () => void;
  open?: (bm: BookmarkRef) => void;
}) {
  const { bookmarks, isBookmarked, addBookmark, isLoading, readFailed } = useBookmarks();
  const { lang } = useGitaLanguage();
  const { colors, typography, spacing, radii } = useTheme();
  const t = useCopy();
  const [text, setText] = React.useState(initial?.text ?? '');
  const [collection, setCollection] = React.useState(initial?.collection ?? '');
  const [related, setRelated] = React.useState(initial?.related);
  const [pick, setPick] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const [limit, setLimit] = React.useState(8);
  const others = bookmarks.filter((b) => b.id !== bookmark.id);
  const linked = others.find((b) => b.id === related);
  const label = (b: BookmarkRef) => contentByLang(lang, b.previewHi, b.previewEn).slice(0, 95);
  const style = {
    ...typography.meaning,
    color: colors.ink,
    borderColor: colors.gold,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.sm,
    minHeight: 48,
  };
  async function save() {
    setBusy(true);
    try {
      await notes.change(bookmark.id, (old) => ({
        opened: old?.opened,
        text: text.trim(),
        collection: collection.trim(),
        related,
      }));
      if (!isBookmarked(bookmark.id)) addBookmark(bookmark);
      close();
    } catch {
      setBusy(false);
      setFailed(true);
    }
  }
  return (
    <>
      <Panel>
        <Label>{label(bookmark)}</Label>
      </Panel>
      <Label heading>{t('private')}</Label>
      <TextInput
        testID="private-text"
        accessibilityLabel={t('private')}
        multiline
        maxLength={2400}
        value={text}
        onChangeText={setText}
        style={{ ...style, minHeight: 110, textAlignVertical: 'top' }}
      />
      <Label>{t('collection')}</Label>
      <TextInput
        accessibilityLabel={t('collection')}
        testID="private-collection"
        value={collection}
        maxLength={48}
        onChangeText={setCollection}
        style={style}
      />
      {linked && open && (
        <Action
          onPress={() => {
            close();
            open(linked);
          }}
        >
          {label(linked)}
        </Action>
      )}
      {!!others.length && (
        <Action onPress={() => setPick(!pick)}>
          {t('related') + (linked ? ' · ' + label(linked) : '  +')}
        </Action>
      )}
      {pick && (
        <Panel>
          {linked && (
            <Action
              onPress={() => {
                setRelated(undefined);
                setPick(false);
              }}
            >
              {'× ' + t('related')}
            </Action>
          )}
          {others.slice(0, limit).map((b) => (
            <Action
              key={b.id}
              onPress={() => {
                setRelated(b.id);
                setPick(false);
              }}
            >
              {label(b)}
            </Action>
          ))}
          {limit < others.length && <Action onPress={() => setLimit((n) => n + 8)}>{'…'}</Action>}
        </Panel>
      )}
      <Label muted>{t('device')}</Label>
      {(failed || readFailed) && <Label>{t('failed')}</Label>}
      <Action
        primary
        testID="save-private-note"
        disabled={busy || readFailed || isLoading}
        onPress={() => void save()}
      >
        {t('save')}
      </Action>
    </>
  );
}

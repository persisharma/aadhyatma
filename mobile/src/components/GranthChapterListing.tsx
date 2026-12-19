import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, Text, View, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import { useGitaLanguage } from '@/data/gita/language';
import type { GitaChapterSummary } from '@/data/gita';
import type { GitaReaderParams } from '@/navigation/types';
import { dynamicLabel } from '@/utils/dynamicLabel';
import { contentByLang, spokenLabel } from '@/utils/localize';
import { titleFontByLang } from '@/utils/langType';
import { useShare } from '@/utils/shareVerse';
import { buildListingShare, type ListingShareItem } from '@/utils/listingShare';
import { getSourceBackground } from '@/data/backgrounds';
import { useReadCoverage } from '@/utils/readCoverageStore';
import { useReadingProgress } from '@/contexts/ReadingProgressContext';
import GranthProgressScope, { chapterProgressValue, useGranthProgressScope } from './GranthProgressScope';
import ReaderHeader from './ReaderHeader';
import FocusedLightStatusBar from './FocusedLightStatusBar';
import ShareButton from './ShareButton';
import LanguageToggle from './LanguageToggle';
import ListingCard, { ListingScope } from '@/components/ListingCard';
import LibraryThumbnail from './LibraryThumbnail';
import CachedArtwork from './CachedArtwork';
import type { GranthPainting } from '@/data/granthListingArt';
import AppIcon from './AppIcon';

export type GranthRow = GitaChapterSummary & {
  testID: string;
  art: GranthPainting;
  // The reader and storage use a Kanda and an absolute verse offset.
  part?: number;
  range?: { hi: string; en: string };
  sarga?: { number: number; start: number };
};

type Group = {
  testID: string;
  label: string;
  title: string;
  count: string;
  art: GranthPainting;
  rows: () => readonly GranthRow[];
  kanda?: number;
  showTitleInPicker?: boolean;
};

type BaseProps = {
  sourceId: string;
  titleHi: string;
  titleEn: string;
  onBack: () => void;
  onOpenChapter: (params: GitaReaderParams) => void;
};
type Props = BaseProps & ({
  rows: readonly GranthRow[];
  groups?: never;
  selections?: never;
} | {
  groups: readonly Group[];
  pickerID: string;
  scope: string;
  shareItems: readonly ListingShareItem[];
  selections?: readonly GranthRow[];
  rows?: never;
});

function Thumbnail({ art }: { art: GranthPainting }) {
  const local = <LibraryThumbnail source={art.local} />;
  return art.scene
    ? <CachedArtwork source={art.scene} style={StyleSheet.absoluteFill} fallback={local} />
    : local;
}

function ReadingCard({ row, sourceId, onOpenChapter, selected }: Pick<BaseProps, 'sourceId' | 'onOpenChapter'> & {
  row: GranthRow; selected: boolean;
}) {
  const { lang } = useGitaLanguage();
  const { getChapterProgress, isLoading } = useReadingProgress();
  const scope = useGranthProgressScope();
  const coverage = useReadCoverage();
  const { chapter, verseCount, sarga, scriptureChapter: ref } = row;
  const start = sarga?.start ?? 0;
  const end = start + verseCount;
  const read = sarga
    ? coverage.countReadInRange(sourceId, chapter, start, end)
    : coverage.getChapterCoverage(sourceId, chapter)?.read ?? 0;
  const title = contentByLang(lang, row.titleHi, row.titleEn);
  const n = ref?.chapter ?? chapter;
  const sequence = row.part ? dynamicLabel(lang, `भाग ${row.part}`, `Part ${row.part}`, 'part', row.part) : sarga
    ? dynamicLabel(lang, `सर्ग ${sarga.number}`, `Sarga ${sarga.number}`, 'sarga', sarga.number)
    : dynamicLabel(lang, `अध्याय ${n}`, `Chapter ${n}`, 'chapter', n);
  const tag = row.range ? `${sequence} · ${contentByLang(lang, row.range.hi, row.range.en)}` : sequence;
  const reference = ref ? dynamicLabel(lang, `स्कन्ध ${ref.canto} · ${tag}`, `Canto ${ref.canto} · ${tag}`, 'canto', ref.canto, tag)
    : sarga ? dynamicLabel(lang, `काण्ड ${chapter} · ${tag}`, `Kanda ${chapter} · ${tag}`, 'kandaTitle', chapter, tag) : tag;
  const count = dynamicLabel(lang, row.part ? `${verseCount} पद` : `${verseCount} श्लोक`, `${verseCount} ${sarga ? 'shlokas' : 'verses'}`,
    row.part ? 'padas' : 'verses', verseCount);
  const reset = () => scope?.askReset({
    sourceId, chapter, label: `${reference} · ${title}`, readCount: read,
    ...(sarga && { range: [start, end - 1] as const }),
  });
  return (
    <ListingCard testID={row.testID} eyebrow={selected ? reference : tag} title={title} meta={count}
      wrapTitle fullHeightThumbnail thumbnail={<Thumbnail art={row.art} />}
      progress={read ? read / verseCount : undefined}
      footer={read === verseCount ? <AppIcon name="check" size={18} /> : undefined}
      accessibilityLabel={`${reference}. ${title}. ${count}. Tap to open.`}
      accessibilityValue={chapterProgressValue(lang, read, verseCount)}
      onLongPress={read ? reset : undefined}
      accessibilityActions={read ? [{ name: 'longpress', label: spokenLabel(lang, 'Reset progress', 'प्रगति रीसेट') }] : undefined}
      onAccessibilityAction={event => { if (read && event.nativeEvent.actionName === 'longpress') reset(); }}
      onPress={() => {
        const pin = getChapterProgress(sourceId, chapter)?.verseIndex;
        onOpenChapter({
          chapter, initialIndex: pin != null && pin >= start && pin < end ? pin : start,
          ...(isLoading && { openedBeforeHydration: true }),
        });
      }} />
  );
}

function GroupCard({ item, sourceId, onPress }: { item: Group; sourceId: string; onPress: () => void }) {
  const coverage = useReadCoverage();
  const scope = useGranthProgressScope();
  const { lang } = useGitaLanguage();
  const cov = item.kanda ? coverage.getChapterCoverage(sourceId, item.kanda) : null;
  const reset = () => {
    if (cov?.read) scope?.askReset({ sourceId, chapter: item.kanda, label: item.title, readCount: cov.read });
  };
  return <ListingCard testID={item.testID} wrapTitle fullHeightThumbnail
    eyebrow={item.label} title={item.title} meta={item.count}
    thumbnail={<Thumbnail art={item.art} />}
    progress={cov?.read ? cov.read / cov.total : undefined}
    onLongPress={cov?.read ? reset : undefined}
    accessibilityValue={cov ? chapterProgressValue(lang, cov.read, cov.total) : undefined}
    accessibilityActions={cov?.read ? [{ name: 'longpress', label: spokenLabel(lang, 'Reset progress', 'प्रगति रीसेट') }] : undefined}
    onAccessibilityAction={event => { if (event.nativeEvent.actionName === 'longpress') reset(); }}
    onPress={onPress} />;
}

export default function GranthChapterListing(props: Props) {
  const { sourceId, titleHi, titleEn, onBack, onOpenChapter, groups, selections } = props;
  const { colors, spacing, radii, typography } = useTheme();
  const { lang } = useGitaLanguage();
  const { share, busy } = useShare();
  const [index, setIndex] = useState(0);
  const [view, setView] = useState<'chapters' | 'groups' | 'selections'>('chapters');
  const current = groups?.[index];
  const choosing = view === 'groups';
  const selected = view === 'selections';
  const rows = useMemo(() => selected && selections ? selections : current ? current.rows() : props.rows ?? [],
    [selected, selections, current, props.rows]);
  const buttonText = { ...typography.catalogBody, color: colors.saffronDeep, fontFamily: titleFontByLang(lang) };
  const listStyle = { paddingHorizontal: spacing.readingGutter, gap: spacing.md, paddingBottom: 40 };
  const summary = selected ? contentByLang(lang, 'भावार्थ सहित चयनित पाठ', 'Selected readings with meanings')
    : props.groups && current ? `${current.kanda || current.showTitleInPicker ? current.label : props.scope} · ${current.count}`
    : dynamicLabel(lang, `${rows.length} अध्याय`, `${rows.length} chapters`, 'chapters', rows.length);
  const shareIndex = () => share(buildListingShare({
    sourceId, titleHi, titleEn, background: getSourceBackground(sourceId),
    items: props.groups ? props.shareItems : rows.map(row => ({
      titleHi: row.titleHi, titleEn: row.titleEn,
      detailHi: `${row.verseCount} श्लोक`, detailEn: `${row.verseCount} verses`,
    })),
  }), lang);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.parchment }} edges={['top', 'left', 'right', 'bottom']}>
      <FocusedLightStatusBar />
      <ReaderHeader variant="index" title={contentByLang(lang, titleHi, titleEn)} onBack={onBack} sideWidth={60}
        right={<ShareButton busy={busy} accessibilityLabel="Share chapter listing"
          accessibilityHint="Share the book contents as cards" onPress={() => void shareIndex()} />} />
      <View style={{ paddingBottom: groups ? 0 : spacing.md }}><LanguageToggle /></View>
      {props.groups && current && (
        <View style={{ flexDirection: 'row', gap: spacing.sm, marginHorizontal: spacing.readingGutter, marginVertical: spacing.sm }}>
          <Pressable testID={props.pickerID} accessibilityRole="button" accessibilityState={{ expanded: choosing }}
            onPress={() => setView(choosing ? 'chapters' : 'groups')}
            style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs,
              minHeight: 44, backgroundColor: colors.parchmentSoft, borderRadius: radii.md, paddingHorizontal: spacing.sm }}>
            <Text style={[buttonText, { flexShrink: 1, textAlign: 'center' }]}>
              {current.kanda || current.showTitleInPicker ? current.title : current.label}
            </Text>
            <View style={{ transform: [{ rotate: choosing ? '-90deg' : '90deg' }] }}>
              <AppIcon name="next" size={16} color={colors.saffronDeep} />
            </View>
          </Pressable>
          {selections && <Pressable testID="bhagavatam-selections" accessibilityRole="button"
            onPress={() => setView(selected ? 'chapters' : 'selections')}
            style={{ flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 44 }}>
            <Text style={[buttonText, { textAlign: 'center' }]}>
              {selected ? contentByLang(lang, 'सभी अध्याय', 'All chapters') : contentByLang(lang, 'चयनित पाठ', 'Selected readings')}
            </Text>
          </Pressable>}
        </View>
      )}
      <GranthProgressScope sourceId={sourceId}>
        {progress => choosing && props.groups ? (
          <FlatList data={groups} key="groups" keyExtractor={item => item.testID}
            contentContainerStyle={listStyle} ListHeaderComponent={<View style={{ gap: spacing.md }}>{progress}<ListingScope>{props.scope}</ListingScope></View>}
            renderItem={({ item, index: next }) => <GroupCard item={item} sourceId={sourceId}
              onPress={() => { setIndex(next); setView('chapters'); }} />} />
        ) : (
          <FlatList key={selected ? 'selections' : index} data={rows}
            keyExtractor={item => item.testID} contentContainerStyle={listStyle}
            ListHeaderComponent={<View style={{ gap: spacing.md }}>{progress}<ListingScope>{summary}</ListingScope></View>}
            renderItem={({ item }) => <ReadingCard row={item} selected={selected}
              sourceId={sourceId} onOpenChapter={onOpenChapter} />} />
        )}
      </GranthProgressScope>
    </SafeAreaView>
  );
}

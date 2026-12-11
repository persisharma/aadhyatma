import React, { useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NavigationProp } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import CatalogBackground from '@/components/CatalogBackground';
import ReaderHeader from '@/components/ReaderHeader';
import SearchBarField from '@/components/SearchBarField';
import FeatureIcon, { type FeatureIconName } from '@/components/FeatureIcon';
import CategoryCard from '@/components/CategoryCard';
import CategoryIcon, { type CategoryIconKey } from '@/components/CategoryIcon';
import { granthTileThumbnails, vratKathaThumbnail } from '@assets/library-thumbnails';
import LibraryThumbnail from '@/components/LibraryThumbnail';
import { libraryTileHeight } from '@/components/launcherTile';
import LibraryCard from '@/components/LibraryCard';
import ListCard, { CardSingleTitle, CardThumb } from '@/components/ListCard';
import ListingCard from '@/components/ListingCard';
import { useLibraryEntryNavigation } from '@/components/useLibraryEntryNavigation';
import TodayRecommendationsRow from '@/components/TodayRecommendationsRow';
import DeityDayLinks from '@/components/DeityDayLinks';
import { readingLinks } from '@/data/readingLinks';
import { categories } from '@/data/categories';
import { library, type ContentCategory, type LibraryEntry } from '@/data/texts';
import { getKathaLibrary } from '@/panchang/vratCatalog';
import { BHOG_CONTENT, isBhogEntryExposed } from '@/panchang/bhogContent';
import { getDaanKathas } from '@/data/daan';
import { getSanatanTopics } from '@/data/sanatan-parichay';
import { kidsStories } from '@/data/kidsStories';
import { VIDHI_ENTRIES } from '@/data/vidhi';
import { useGitaLanguage } from '@/data/gita/language';
import { useNewContent } from '@/contexts/NewContentContext';
import {
  moreTabTarget,
  navigateReadingLink,
  panchangTabTarget,
} from '@/navigation/entryRoutes';
import { FEATURE_TOOL_DOORS, openFeatureDoor } from '@/navigation/featureDoors';
import type { HomeStackParamList, TabParamList } from '@/navigation/types';
import { useTheme } from '@/theme/ThemeContext';
import { contentByLang } from '@/utils/localize';
import { titleFontByLang } from '@/utils/langType';

type Props = NativeStackScreenProps<HomeStackParamList, 'ReadingLibrary'>;
type Shelf = {
  hi: string;
  en: string;
  icon: CategoryIconKey | React.ReactElement;
  open: () => void;
  category?: ContentCategory;
  testID?: string;
  status?: LibraryEntry['status'];
  hasNew?: boolean;
};
type Row = Pick<Shelf, 'hi' | 'en' | 'open'> & { book?: LibraryEntry };
const granths = library.filter(entry => entry.category === 'granth' && !entry.hidden);
const fold = (s: string) =>
  s
    .normalize('NFC')
    .toLowerCase()
    .replace(/[\u00c0-\u024f\u1e00-\u1eff]/g, (c) => c.normalize('NFD')[0]);

export default function ReadingLibraryScreen({ navigation, route }: Props) {
  const features = route.params?.features;
  const tabs = navigation.getParent<NavigationProp<TabParamList>>();
  const { lang } = useGitaLanguage();
  const { colors, radii, spacing, typography } = useTheme();
  const { hasNewInCategory, isNew } = useNewContent();
  const { openEntry, resumeSheet } = useLibraryEntryNavigation(navigation);
  const { width, fontScale } = useWindowDimensions();
  const [query, setQuery] = useState('');
  const [detail, setDetail] = useState<'bhog' | 'giving'>();
  const label = (hi: string, en: string) => contentByLang(lang, hi, en);
  const shelf = (hi: string, en: string, icon: CategoryIconKey | React.ReactElement, open: () => void): Shelf => ({
    hi,
    en,
    icon,
    open,
  });
  const form = (id: ContentCategory): Shelf => {
    const c = categories.find((item) => item.id === id)!;
    return {
      hi: c.nameHi,
      en: c.shortNameEn ?? c.nameEn,
      icon: id,
      category: id,
      open: () => navigation.navigate('CategoryList', { categoryId: id }),
    };
  };
  const books = form('granth');
  const kathas = shelf('व्रत और पर्व कथाएँ', 'Vrat & festival kathas', 'vrat', () =>
    navigation.navigate('KathaLibrary'),
  );
  const recite = (['chalisa', 'aarti', 'stotram', 'kavacham', 'ashtakam', 'suktam', 'japam'] as const).map(form);
  const featureIcons: Record<FeatureIconName, React.ReactElement> = {
    routine: <FeatureIcon name="routine" size={56} />,
    sankalp: <FeatureIcon name="sankalp" size={56} />,
    'daan-punya': <FeatureIcon name="daan-punya" size={56} />,
    'daily-bhakti': <FeatureIcon name="daily-bhakti" size={56} />,
    'pitru-smaran': <FeatureIcon name="pitru-smaran" size={56} />,
    'home-widgets': <FeatureIcon name="home-widgets" size={56} />,
    theerth: <FeatureIcon name="theerth" size={56} />,
    'puja-vidhi': <FeatureIcon name="puja-vidhi" size={56} />,
    jijnasa: <FeatureIcon name="jijnasa" size={56} />,
  };
  const learning = [
    shelf('बच्चों की चित्र-कथाएँ', 'Stories for kids', 'sanskar', () => navigation.navigate('KidsStoryLibrary')),
    shelf('रामायण कॉमिक', 'Ramayan comics', 'granth', () => navigation.navigate('RamayanComic')),
    shelf('सनातन परिचय', 'Sanatan Parichay', 'granth', () => navigation.navigate('SanatanParichay')),
    shelf('देवता परिचय', 'Deities', 'deity', () => navigation.navigate('DeityIndex')),
    shelf('तीर्थ और मंदिर', 'Temples & pilgrimages', featureIcons.theerth, () =>
      navigation.navigate('TheerthMap'),
    ),
  ];
  const rituals = [
    shelf('पूजा विधि', 'Guided pujas', featureIcons['puja-vidhi'], () =>
      navigation.navigate('VidhiCatalog'),
    ),
    shelf('भोग और नैवेद्य', 'Food offerings', 'vrat', () => setDetail('bhog')),
    shelf('दान कथाएँ', 'Stories of giving', 'daan', () => setDetail('giving')),
    shelf('पितृ परिचय', 'Ancestor traditions', 'sanskar', () =>
      tabs.navigate('MoreTab', moreTabTarget('PitruParichayReader')),
    ),
    shelf('नवग्रह परिचय', 'Nine grahas', 'insight', () => navigation.navigate('GrahaReference')),
    shelf('व्रत और उपवास', 'Vrat guides', 'vrat', () =>
      tabs.navigate('VratTab', panchangTabTarget('ObservanceList', { category: 'vrat' })),
    ),
    shelf('वास्तु मार्गदर्शन', 'Vastu guidance', 'purpose', () =>
      tabs.navigate('MoreTab', moreTabTarget('VastuDisha')),
    ),
    shelf('आज का विधान', 'Today’s guide', featureIcons.jijnasa, () =>
      navigation.navigate('TodayVidhan'),
    ),
    shelf('सुविचार', 'Devotional reflections', 'granth', () => navigation.navigate('Suvichar')),
  ];
  // The grid is the shared feature-door registry (design.md §36.1): Search reads
  // the same list, so a tool cannot exist in one and be missing from the other.
  const tools: Shelf[] = FEATURE_TOOL_DOORS.map((door) => ({
    hi: door.hi,
    en: door.en,
    icon: typeof door.icon === 'string' ? door.icon : featureIcons[door.icon.feature],
    testID: `feature-door-${door.id}`,
    open: () => openFeatureDoor(navigation, door, door.id === 'library'),
  }));
  const giving: Row[] = getDaanKathas().map((k) => ({
    hi: k.titleHi,
    en: k.titleEn,
    open: () => navigation.navigate('DaanKatha', { kathaId: k.id }),
  }));
  const bhog: Row[] = BHOG_CONTENT.filter(isBhogEntryExposed)
    .filter((b) => b.vidhiIds.length || b.observanceIds.length)
    .map((b) => ({
      hi: b.titleHi,
      en: b.titleEn,
      open: () =>
        b.vidhiIds.length
          ? navigation.navigate('VidhiDetail', { vidhiId: b.vidhiIds[0] })
          : tabs.navigate('VratTab', panchangTabTarget('ObservanceDetail', { ruleId: b.observanceIds[0] })),
    }));
  const term = fold(query.trim());
  const searchRows = (): Row[] =>
    [
      ...(features ? [books] : []),
      kathas,
      ...recite,
      ...learning,
      ...rituals,
      form('sanskar'),
      ...(features ? tools : []),
      ...library
        .filter((e) => !e.hidden && e.status === 'active')
        .map((e) => ({
          hi: e.nameHi,
          en: e.nameEn,
          book: e.category === 'granth' ? e : undefined,
          // Every text keeps its saved place: `openEntry` offers the resume
          // sheet, or marks seen and opens from the start (design.md §40).
          open: () => openEntry(e),
        })),
      ...readingLinks.map((r) => ({
        hi: r.titleHi,
        en: r.titleEn,
        open: () => navigateReadingLink(navigation, r.id),
      })),
      ...getKathaLibrary().map((k) => ({
        hi: k.titleHi,
        en: k.titleEn,
        open: () => navigation.navigate('VratKathaReader', { kathaId: k.id }),
      })),
      ...getSanatanTopics().map((t) => ({
        hi: t.title[0],
        en: t.title[1],
        open: () => navigation.navigate('SanatanReader', { topicId: t.id }),
      })),
      ...kidsStories.map((s) => ({
        hi: s.title.hi,
        en: s.title.en,
        open: () => navigation.navigate('KidsStoryReader', { storyId: s.id }),
      })),
      ...VIDHI_ENTRIES.map((v) => ({
        hi: v.titleHi,
        en: v.titleEn,
        open: () => navigation.navigate('VidhiDetail', { vidhiId: v.id }),
      })),
      ...bhog,
      ...giving,
    ].filter((r) => fold([r.hi, r.en, label(r.hi, r.en)].join(' ')).includes(term));
  // Mixed search results keep the ListCard reading actions.
  const bookTitle = lang === 'en' ? typography.listingTitleLatin : typography.listingTitle;
  const bookRowMinHeight = Math.max(90, Math.ceil(bookTitle.lineHeight * fontScale * 2) + 46);
  const bookCard = (entry: LibraryEntry, onPress: () => void) => (
    <LibraryCard
      key={entry.id}
      testID={`library-granth-${entry.id}`}
      entry={entry}
      showDetails={false}
      style={{ minHeight: bookRowMinHeight }}
      onPress={entry.status === 'active' ? onPress : undefined}
    />
  );
  const granthTile = (entry: LibraryEntry): Shelf => {
    const artwork = granthTileThumbnails[entry.id];
    return {
      hi: entry.nameHi,
      en: entry.nameEn,
      icon: artwork ? (
        <LibraryThumbnail source={artwork} borderRadius={radii.lg - 1} />
      ) : 'granth',
      open: () => openEntry(entry),
      testID: `library-granth-${entry.id}`,
      status: entry.status,
      hasNew: isNew(entry.id),
    };
  };
  const group = (
    hi: string,
    en: string,
    items: Shelf[],
    { covers = false, wideTiles = false }: { covers?: boolean; wideTiles?: boolean } = {},
  ) => {
    const columns = covers || fontScale > 1.2 ? 2 : 3;
    const w = Math.floor((width - 2 * spacing.lg - (columns - 1) * 10) / columns);
    const tileHeight = libraryTileHeight(w, fontScale > 1.2);
    return (
      <View style={[styles.group, wideTiles && { marginTop: spacing.md, gap: spacing.sm }]}>
        <Text
          accessibilityRole="header"
          style={{ fontFamily: titleFontByLang(lang), fontSize: 16, color: colors.inkSoft }}
        >
          {label(hi, en)}
        </Text>
        <View style={[styles.grid, wideTiles && { rowGap: spacing.sm }]}>
          {items.map((item) => (
            <View key={item.testID ?? item.en} style={{ width: w }}>
              <CategoryCard
                testID={item.testID}
                variant="launcher"
                status={item.status ?? 'active'}
                nameHi={item.hi}
                nameEn={item.en}
                launcherLabelLines={wideTiles && fontScale > 1.2 ? 0 : 2}
                reserveLauncherLabelSpace={wideTiles}
                launcherHeight={tileHeight}
                hasNew={item.hasNew ?? (!!item.category && hasNewInCategory(item.category))}
                onPress={item.open}
                icon={
                  covers ? (
                    <Image
                      source={
                        item === books
                          ? require('../../assets/home-readings/gita.jpg')
                          : require('../../assets/sanatan-parichay/basics.webp')
                      }
                      resizeMode="cover"
                      accessible={false}
                      style={{ width: w - 2, height: tileHeight - 2, borderRadius: 16 }}
                    />
                  ) : typeof item.icon === 'string' ? (
                    <CategoryIcon iconKey={item.icon} size={59} />
                  ) : (
                    item.icon
                  )
                }
              />
            </View>
          ))}
        </View>
      </View>
    );
  };
  const title =
    detail === 'bhog'
      ? label('भोग और नैवेद्य', 'Food offerings')
      : detail === 'giving'
        ? label('दान कथाएँ', 'Stories of giving')
        : features
          ? label('सभी सुविधाएँ', 'All features')
          : label('पुस्तकालय', 'Library');
  const rows = detail ? (detail === 'bhog' ? bhog : giving) : term ? searchRows() : undefined;
  return (
    <View style={styles.root}>
      <CatalogBackground />
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <ReaderHeader title={title} onBack={() => (detail ? setDetail(undefined) : navigation.goBack())} />
        <ScrollView
          key={detail || 'catalog'}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: 40 }}
        >
          {!detail && (
            <SearchBarField
              testID="reading-library-search"
              value={query}
              onChangeText={setQuery}
              placeholder={label('पाठ, कथा या संग्रह खोजें', 'Search readings and collections')}
            />
          )}
          {rows ? (
            <View style={[styles.group, { gap: spacing.md }]}>
              {rows.map((r, i) => r.book ? bookCard(r.book, r.open) : (
                <ListingCard
                  thumbnail={<CategoryIcon iconKey="granth" />}
                  meta={null}
                  key={r.en + i}
                  language={lang}
                  title={label(r.hi, r.en)}
                  onPress={r.open}
                />
              ))}
              {!detail && (
                <ListingCard
                  thumbnail={<CategoryIcon iconKey="purpose" />}
                  meta={null}
                  title={label('पूरे ऐप में खोजें', 'Search the whole app')}
                  language={lang}
                  onPress={() => navigation.navigate('Search', { initialQuery: query.trim() })}
                />
              )}
            </View>
          ) : (
            <>
              {features && group('सभी सुविधाएँ', 'All features', tools)}
              {features ? group('ग्रन्थ और कथा', 'Books and kathas', [books, kathas], { covers: true }) : (
                <>
                  {group('ग्रन्थ', 'Sacred Books', granths.map(granthTile), { wideTiles: true })}
                  <View style={styles.group}>
                    <ListCard
                      testID="library-vrat-kathas"
                      style={styles.shortcut}
                      leading={<CardThumb><LibraryThumbnail source={vratKathaThumbnail} borderRadius={radii.md} /></CardThumb>}
                      onPress={kathas.open}
                    >
                      <CardSingleTitle titleHi={kathas.hi} titleEn={kathas.en} />
                    </ListCard>
                    {/* The Library's door to saved verses (design.md §24): pushes
                        the list on this stack, so Back from a verse returns to it. */}
                    <ListCard
                      testID="library-saved-verses"
                      style={styles.shortcut}
                      leading={<CardThumb><CategoryIcon iconKey="granth" /></CardThumb>}
                      onPress={() => navigation.navigate('Wishlist')}
                    >
                      <CardSingleTitle titleHi="संग्रह" titleEn="Saved verses" />
                    </ListCard>
                  </View>
                </>
              )}
              {group('नित्य पाठ', 'Daily recitation', recite)}
              {group('कथाएँ और परिचय', 'Stories and learning', learning)}
              {group('विधि और परंपरा', 'Rituals and traditions', rituals)}
              {features && (
                <>
                  <TodayRecommendationsRow />
                  <DeityDayLinks />
                </>
              )}
            </>
          )}
        </ScrollView>
      </SafeAreaView>
      {resumeSheet}
    </View>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1 },
  shortcut: { marginBottom: 0 },
  group: { marginTop: 20, gap: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
});

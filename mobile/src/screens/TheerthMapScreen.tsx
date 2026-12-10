import React, { useMemo, useState } from 'react';
import {
  AccessibilityInfo,
  findNodeHandle,
  Modal,
  useWindowDimensions,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTheme } from '@/theme/ThemeContext';
import { fontFamilies } from '@/theme/typography';
import { useGitaLanguage, type Lang } from '@/data/gita/language';
import { backLabel } from '@/utils/a11yLabels';
import { contentByLang, pick, isDevanagariLang } from '@/utils/localize';
import { cardFontByLang, isLatinLang } from '@/utils/langType';
import { useNewContent, templeNewKey } from '@/contexts/NewContentContext';
import BackgroundLayer from '@/components/BackgroundLayer';
import LanguageToggle from '@/components/LanguageToggle';
import IndiaMap, { type IndiaMapPin } from '@/components/IndiaMap';
import StoryIcon from '@/components/StoryIcon';
import DeityIcon from '@/components/DeityIcon';
import ListCard, { CardThumb, CardTitles } from '@/components/ListCard';
import { deityIconKey } from '@/data/deities';
import type { DeityIconKey } from '@/data/deities';
import {
  temples,
  templesInGroup,
  otherFamous,
  groupMeta,
  groupOrder,
  type TempleListEntry,
  type TheerthGroup,
} from '@/data/theerth/temples';
import type { HomeStackParamList } from '@/navigation/types';
import { useTourTarget } from '@/components/tour/tourTargets';

type Props = NativeStackScreenProps<HomeStackParamList, 'TheerthMap'>;
type ListMode = 'category' | 'state';
type CategoryKey = TheerthGroup | 'other';

const CATEGORY_KEYS: readonly CategoryKey[] = [...groupOrder, 'other'];

function categoryTemples(key: CategoryKey): TempleListEntry[] {
  return key === 'other' ? otherFamous() : templesInGroup(key);
}

function categoryLabel(key: CategoryKey, lang: Lang): string {
  if (key === 'other')
    return pick(lang, {
      hi: 'अन्य प्रसिद्ध तीर्थ',
      en: 'Other Famous Temples',
      gu: 'અન્ય પ્રસિદ્ધ તીર્થ',
      kn: 'ಇತರ ಪ್ರಸಿದ್ಧ ತೀರ್ಥ',
      mr: 'इतर प्रसिद्ध तीर्थ',
      te: 'ఇతర ప్రసిద్ధ తీర్థాలు',
    });
  const m = groupMeta[key];
  return contentByLang(lang, m.nameHi, m.nameEn);
}

const stateName = (t: TempleListEntry, lang: Lang) => contentByLang(lang, t.stateHi, t.stateEn);
const templeName = (t: TempleListEntry, lang: Lang) => contentByLang(lang, t.nameHi, t.nameEn);
const templeCity = (t: TempleListEntry, lang: Lang) =>
  `${contentByLang(lang, t.cityHi, t.cityEn)}, ${contentByLang(lang, t.stateHi, t.stateEn)}`;

export default function TheerthMapScreen({ navigation, route }: Props) {
  const { colors, typography, spacing, radii } = useTheme();
  const { lang } = useGitaLanguage();
  const { isNew, markSeen } = useNewContent();
  // Feature-tour anchor for the Theerth "inside" step (design.md §47).
  const theerthInsideRef = useTourTarget('theerthInside');
  const group = route.params?.group as CategoryKey | undefined;
  const stateEn = route.params?.stateEn;
  const isDrill = !!group || !!stateEn;

  // Opening a temple acknowledges its NEW chip, mirroring how opening a text
  // markSeen()s a LibraryCard before navigating.
  const handleTemplePress = (id: string) => {
    markSeen(templeNewKey(id));
    navigation.navigate('TheerthDetail', { templeId: id });
  };
  const isTempleNew = (id: string) => isNew(templeNewKey(id));

  return (
    <View style={styles.root}>
      {/* No decorative image backdrop on Theerth: the busy books/japa-mala sketch
          showed through behind the transparent India map and camouflaged the
          saffron outline + pins. A flat parchment gradient keeps the map legible. */}
      <BackgroundLayer source={null} />
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
        <TopBar
          title={
            isDrill
              ? group
                ? categoryLabel(group, lang)
                : drillStateTitle(stateEn!, lang)
              : pick(lang, { hi: 'तीर्थ', en: 'Theerth', gu: 'તીર્થ', kn: 'ತೀರ್ಥ', mr: 'तीर्थ', te: 'తీర్థాలు' })
          }
          onBack={() => navigation.goBack()}
          colors={colors}
          typography={typography}
        />
        {isDrill ? (
          <DrillIn
            key={group ?? stateEn}
            group={group}
            stateEn={stateEn}
            lang={lang}
            colors={colors}
            typography={typography}
            radii={radii}
            spacing={spacing}
            isTempleNew={isTempleNew}
            onTemplePress={handleTemplePress}
          />
        ) : (
          <Listing
            lang={lang}
            colors={colors}
            typography={typography}
            radii={radii}
            spacing={spacing}
            isTempleNew={isTempleNew}
            firstCardRef={theerthInsideRef}
            onOpenCategory={(key) => navigation.push('TheerthMap', { group: key })}
            onOpenState={(s) => navigation.push('TheerthMap', { stateEn: s })}
          />
        )}
      </SafeAreaView>
    </View>
  );
}

function drillStateTitle(stateEn: string, lang: Lang): string {
  const t = temples.find((x) => x.stateEn === stateEn);
  return t ? stateName(t, lang) : stateEn;
}

type ThemeBits = {
  colors: ReturnType<typeof useTheme>['colors'];
  typography: ReturnType<typeof useTheme>['typography'];
  radii: ReturnType<typeof useTheme>['radii'];
  spacing: ReturnType<typeof useTheme>['spacing'];
};

function TopBar({
  title,
  onBack,
  colors,
  typography,
}: {
  title: string;
  onBack: () => void;
  colors: ThemeBits['colors'];
  typography: ThemeBits['typography'];
}) {
  const { lang } = useGitaLanguage();
  return (
    <>
      <View style={styles.topBar}>
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel={backLabel(lang)}
          hitSlop={16}
          style={({ pressed }) => [
            styles.backBtn,
            { backgroundColor: colors.parchmentSoft, borderColor: colors.divider },
            pressed && { opacity: 0.7 },
          ]}
        >
          <Text style={{ color: colors.inkSoft, fontSize: 18 }}>{'‹'}</Text>
        </Pressable>
        <Text
          numberOfLines={1}
          style={{
            fontFamily: typography.readerTitle.fontFamily,
            fontSize: typography.readerTitle.fontSize,
            color: colors.ink,
            maxWidth: 220,
          }}
        >
          {title}
        </Text>
        <View style={styles.backBtnSpacer} />
      </View>
      {/* Language toggle at the top, consistent across every Theerth screen. */}
      <View style={styles.langRow}>
        <LanguageToggle />
      </View>
    </>
  );
}

/** Pilgrimage listing: By Category / By State cards. No map, no add-to-routine. */
function Listing({
  lang,
  colors,
  typography,
  radii,
  spacing,
  isTempleNew,
  firstCardRef,
  onOpenCategory,
  onOpenState,
}: {
  lang: Lang;
  isTempleNew: (id: string) => boolean;
  firstCardRef?: React.Ref<View>;
  onOpenCategory: (key: CategoryKey) => void;
  onOpenState: (stateEn: string) => void;
} & ThemeBits) {
  const [mode, setMode] = useState<ListMode>('category');

  // A browse card flags NEW when any temple it leads to is still unseen — the
  // group/state equivalent of LibraryCard's per-text chip.
  const categoryCards = useMemo(
    () =>
      CATEGORY_KEYS.map((key) => {
        const list = categoryTemples(key);
        return { key, label: categoryLabel(key, lang), count: list.length, hasNew: list.some((t) => isTempleNew(t.id)) };
      }).filter((c) => c.count > 0),
    [lang, isTempleNew],
  );

  const stateCards = useMemo(() => {
    const map = new Map<string, TempleListEntry[]>();
    temples.forEach((t) => {
      if (!map.has(t.stateEn)) map.set(t.stateEn, []);
      map.get(t.stateEn)!.push(t);
    });
    return [...map.entries()]
      .map(([key, list]) => ({
        key,
        label: stateName(list[0], lang),
        count: list.length,
        hasNew: list.some((t) => isTempleNew(t.id)),
      }))
      .sort((a, b) => a.key.localeCompare(b.key));
  }, [lang, isTempleNew]);

  return (
    <ScrollView
      contentContainerStyle={[styles.scroll, { paddingHorizontal: spacing.xxl, paddingBottom: spacing.xxl * 2 }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.viewToggleRow}>
        <ModeToggle mode={mode} onChange={setMode} lang={lang} colors={colors} typography={typography} radii={radii} />
      </View>
      {(mode === 'category' ? categoryCards : stateCards).map((c, i) => {
        const card = (
          <BrowseCard
            name={c.label}
            meta={`${c.count} ${pick(lang, { hi: 'तीर्थ', en: 'temples', gu: 'તીર્થ', kn: 'ತೀರ್ಥ', mr: 'तीर्थ', te: 'తీర్థాలు' })}`}
            hasNew={c.hasNew}
            lang={lang}
            colors={colors}
            typography={typography}
            radii={radii}
            onPress={() => (mode === 'category' ? onOpenCategory(c.key as CategoryKey) : onOpenState(c.key))}
          />
        );
        return i === 0 ? (
          <View key={c.key} ref={firstCardRef} collapsable={false}>
            {card}
          </View>
        ) : (
          <React.Fragment key={c.key}>{card}</React.Fragment>
        );
      })}
    </ScrollView>
  );
}

/** Drill-in: real India map (scoped) + a flat list of just this subsection. */
function DrillIn({
  group,
  stateEn,
  lang,
  colors,
  typography,
  radii,
  spacing,
  isTempleNew,
  onTemplePress,
}: {
  group?: CategoryKey;
  stateEn?: string;
  lang: Lang;
  isTempleNew: (id: string) => boolean;
  onTemplePress: (id: string) => void;
} & ThemeBits) {
  const list = useMemo<TempleListEntry[]>(() => {
    const base = group ? categoryTemples(group) : temples.filter((t) => t.stateEn === stateEn);
    return [...base].sort((a, b) => templeName(a, lang).localeCompare(templeName(b, lang)) || a.id.localeCompare(b.id));
  }, [group, stateEn, lang]);

  const { width: screenWidth, fontScale } = useWindowDimensions();
  const [selection, setSelection] = useState<string[]>([]);
  const titleRef = React.useRef<Text>(null);
  const dismiss = () => setSelection([]);
  const focusTitle = () => {
    const node = findNodeHandle(titleRef.current);
    if (node != null) AccessibilityInfo.setAccessibilityFocus(node);
  };
  const chooseTitle = pick(lang, { hi: 'तीर्थ चुनें', en: 'Choose a temple', gu: 'તીર્થ પસંદ કરો', kn: 'ತೀರ್ಥವನ್ನು ಆರಿಸಿ', mr: 'तीर्थ निवडा', te: 'తీర్థం ఎంచుకోండి' });
  const mapWidth = Math.min(screenWidth - 2 * spacing.xxl, 320);

  const pins: IndiaMapPin[] = useMemo(
    () =>
      list.map((t) => ({
        id: t.id,
        lat: t.coordinates.lat,
        lng: t.coordinates.lng,
        label: templeName(t, lang),
        deityKey: deityIconKey(t.deity),
      })),
    [list, lang],
  );

  const renderRow = (temple: TempleListEntry) => (
    <BrowseCard
      key={temple.id}
      deityKey={deityIconKey(temple.deity)}
      name={templeName(temple, lang)}
      meta={templeCity(temple, lang)}
      hasNew={isTempleNew(temple.id)}
      lang={lang}
      colors={colors}
      typography={typography}
      radii={radii}
      onPress={() => {
        if (selection.length) dismiss();
        onTemplePress(temple.id);
      }}
    />
  );

  return (
    <ScrollView
      contentContainerStyle={[styles.scroll, { paddingHorizontal: spacing.xxl, paddingBottom: spacing.xxl * 2 }]}
      showsVerticalScrollIndicator={false}
    >
      <IndiaMap
        pins={pins}
        width={mapWidth}
        fontScale={fontScale}
        chooser={{
          label: count => `${chooseTitle} (${count}): ${pick(lang, { en: 'Nearby temples', hi: 'आस-पास के तीर्थ', gu: 'નજીકનાં તીર્થ', kn: 'ಹತ್ತಿರದ ತೀರ್ಥಗಳು', mr: 'जवळची तीर्थे', te: 'సమీప తీర్థాలు' })}`,
          open: setSelection,
        }}
        onPinPress={onTemplePress}
        highlightStateEn={stateEn}
      />
      <Text
        style={[
          styles.hint,
          {
            color: colors.inkMuted,
            fontFamily: typography.swipeHint.fontFamily,
            fontSize: typography.swipeHint.fontSize,
            marginTop: spacing.lg,
            marginBottom: spacing.lg,
          },
        ]}
      >
        {pick(lang, {
          hi: 'पिन छूकर मंदिर की कथा पढ़ें',
          en: 'Tap a pin to read the temple’s story',
          gu: 'પિન સ્પર્શ કરી મંદિરની કથા વાંચો',
          kn: 'ಪಿನ್ ಸ್ಪರ್ಶಿಸಿ ದೇವಸ್ಥಾನದ ಕಥೆ ಓದಿ',
          mr: 'पिनला स्पर्श करून मंदिराची कथा वाचा',
          te: 'పిన్‌ను తాకి ఆలయ కథ చదవండి',
        })}
      </Text>
      {list.map(renderRow)}
      {selection.length > 0 && (
        <Modal visible onShow={focusTitle} onRequestClose={dismiss} presentationStyle="pageSheet">
          <SafeAreaView style={[styles.safe, { backgroundColor: colors.parchmentSoft }]} accessibilityViewIsModal onAccessibilityEscape={dismiss}>
            <ScrollView contentContainerStyle={{ padding: spacing.xxl }}>
              <Text ref={titleRef} accessible accessibilityRole="header" style={[typography.readerTitle, { fontFamily: cardFontByLang(lang), color: colors.ink }]}>{chooseTitle}</Text>
              {list.filter(t => selection.includes(t.id)).map(renderRow)}
              <Pressable accessibilityRole="button" onPress={dismiss} style={{ minHeight: 48, justifyContent: 'center' }}>
                <Text style={{ color: colors.ink }}>{backLabel(lang)}</Text>
              </Pressable>
            </ScrollView>
          </SafeAreaView>
        </Modal>
      )}
    </ScrollView>
  );
}

function ModeToggle({
  mode,
  onChange,
  lang,
  colors,
  typography,
  radii,
}: {
  mode: ListMode;
  onChange: (next: ListMode) => void;
  lang: Lang;
} & Omit<ThemeBits, 'spacing'>) {
  const options: { value: ListMode; hi: string; en: string }[] = [
    { value: 'state', hi: 'राज्य', en: 'By State' },
    { value: 'category', hi: 'श्रेणी', en: 'By Category' },
  ];
  return (
    <View
      style={[toggleStyles.group, { backgroundColor: colors.parchmentSoft, borderColor: colors.divider, borderRadius: radii.pill }]}
      accessibilityRole="radiogroup"
    >
      {options.map((opt) => {
        const selected = mode === opt.value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            hitSlop={6}
            style={({ pressed }) => [
              toggleStyles.half,
              { backgroundColor: selected ? colors.saffronTint : 'transparent', borderRadius: radii.pill },
              pressed && !selected && { opacity: 0.7 },
            ]}
          >
            <Text
              style={{
                fontFamily: cardFontByLang(lang),
                fontSize: isLatinLang(lang) ? 14 : 15,
                fontStyle: lang === 'en' ? 'italic' : 'normal',
                color: selected ? colors.saffronDeep : colors.inkMuted,
              }}
            >
              {contentByLang(lang, opt.hi, opt.en)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function BrowseCard({
  deityKey,
  name,
  meta,
  hasNew,
  lang,
  colors,
  typography,
  radii,
  onPress,
}: {
  deityKey?: DeityIconKey;
  name: string;
  meta: string;
  hasNew?: boolean;
  lang: Lang;
  onPress: () => void;
} & Omit<ThemeBits, 'spacing'>) {
  // Card titles follow the active language's face (design.md §type-scale):
  // Devanagari for hi; Cormorant Bold for en, sized a step up + 0.3 tracking
  // so the lighter Latin face reads at parity with the denser Devanagari.
  const title = {
    text: name,
    fontFamily:
      lang === 'gu'
        ? fontFamilies.gujaratiBold
        : lang === 'kn'
          ? fontFamilies.kannadaBold
          : lang === 'te' ? fontFamilies.teluguBold : isDevanagariLang(lang)
            ? typography.cardHindi.fontFamily
            : fontFamilies.latinBold,
    fontSize: isLatinLang(lang) ? 19 : 17,
    fontStyle: 'normal' as const,
    letterSpacing: lang === 'en' ? 0.3 : undefined,
  };
  return (
    <ListCard
      size="compact"
      onPress={onPress}
      accessibilityLabel={hasNew ? `${name}. New.` : name}
      leading={
        <CardThumb>
          {/* Temple rows show their presiding deity's glyph (trishul, chakra,
              lotus…); the grouping rows (category/state), which span many
              deities, keep the illustrated temple miniature (design.md §26/§47). */}
          {deityKey
            ? <DeityIcon iconKey={deityKey} />
            : <StoryIcon name="theerth" size={36} />}
        </CardThumb>
      }
      overlay={hasNew ? (
        <View
          style={[rowStyles.badge, { backgroundColor: colors.newBadgeBg, borderRadius: radii.pill }]}
          pointerEvents="none"
        >
          <Text style={[rowStyles.badgeText, { color: colors.newBadgeText, letterSpacing: 1.6 }]}>
            NEW
          </Text>
        </View>
      ) : null}
    >
      <CardTitles primary={title} meta={meta} />
    </ListCard>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 14,
    paddingBottom: 14,
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backBtnSpacer: { width: 34, height: 34 },
  langRow: { alignItems: 'center', paddingTop: 2, paddingBottom: 10 },
  viewToggleRow: { alignItems: 'center', paddingBottom: 14, paddingTop: 2 },
  scroll: { paddingTop: 4 },
  hint: { textAlign: 'center', fontStyle: 'italic', includeFontPadding: false },
});

const toggleStyles = StyleSheet.create({
  group: { flexDirection: 'row', borderWidth: 1, padding: 3, alignSelf: 'center' },
  half: { minWidth: 100, minHeight: 44, paddingVertical: 11, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
});

const rowStyles = StyleSheet.create({
  badge: {
    position: 'absolute',
    top: 8,
    right: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
});

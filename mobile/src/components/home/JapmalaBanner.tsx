import React from 'react';
import { Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient as SvgGradient, Path, Stop, Text as SvgText } from 'react-native-svg';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTilePress } from '@/contexts/TilePressContext';
import { useJapamCounter } from '@/contexts/JapamCounterContext';
import { useGitaLanguage, type Lang } from '@/data/gita/language';
import { findJapamMantra, JAPAM_BEADS_PER_ROUND } from '@/data/japam';
import { getPracticeHymn } from '@/data/practiceHymn';
import { library } from '@/data/texts';
import { navigateReadingLink, navigateToEntryStart, navigateToProgress } from '@/navigation/entryRoutes';
import { useReadingProgress } from '@/contexts/ReadingProgressContext';
import type { HomeStackParamList } from '@/navigation/types';
import { contentByLang, pick } from '@/utils/localize';
import AppIcon from '@/components/AppIcon';
import { titleFontByLang } from '@/utils/langType';

const curve =
  'M86 32 C66 12 54 4 36 5 C-4 6 -4 58 36 59 C55 60 70 48 86 32 C105 13 120 4 137 5 C177 6 177 58 137 59 C117 60 104 49 86 32 Z';
// Native SVG dash distances use viewBox units, even when rendered at phone size.
const loopLength = 416.63;
// ananta-jap.jpg is 1102 × 292.
export const JAPMALA_ART_RATIO = 1102 / 292;
const numerals: Record<Lang, string> = { hi: 'hi-IN-u-nu-deva', gu: 'gu-IN-u-nu-gujr', kn: 'kn-IN-u-nu-knda', en: 'en-IN', mr: 'mr-IN-u-nu-deva', te: 'te-IN-u-nu-telu' };

export default function JapmalaBanner({
  navigation,
}: {
  navigation: NativeStackNavigationProp<HomeStackParamList, 'Home'>;
}) {
  const { lang } = useGitaLanguage();
  const press = useTilePress();
  const { fontScale } = useWindowDimensions();
  const { entries, recitations, getEntry } = useJapamCounter();
  const { getProgress } = useReadingProgress();
  const fmt = React.useMemo(() => new Intl.NumberFormat(numerals[lang]), [lang]);
  const mantraId = React.useMemo(
    () =>
      Object.keys(entries)
        .sort((a, b) => entries[b].updatedAt - entries[a].updatedAt)
        .find((id) => findJapamMantra(id)) ?? 'sita-ram-naam',
    [entries],
  );
  const lastHymn = React.useMemo(
    () =>
      Object.keys(recitations)
        .sort((a, b) => recitations[b].updatedAt - recitations[a].updatedAt)
        .map(getPracticeHymn)
        .find(Boolean),
    [recitations],
  );
  const mantra = findJapamMantra(mantraId)!;
  const beads = getEntry(mantraId);
  const hymn = lastHymn && recitations[lastHymn.id].updatedAt > beads.updatedAt ? lastHymn : undefined;
  const count = hymn ? recitations[hymn.id].count : beads.count;
  const title = hymn
    ? contentByLang(lang, hymn.nameHi, hymn.nameEn)
    : mantraId === 'sita-ram-naam'
      ? contentByLang(lang, 'सीता राम', 'Sita Ram')
      : contentByLang(lang, mantra.nameHi, mantra.nameEn);
  // The banner's job is to lead to the Japmala section, so its name is the title.
  const label = pick(lang, { hi: 'जपमाला', en: 'Japmala', gu: 'જપમાળા', kn: 'ಜಪಮಾಲೆ', mr: 'जपमाळ', te: 'జపమాల' });
  const fontFamily = titleFontByLang(lang);
  const stat = hymn
    ? contentByLang(lang, 'पाठ', 'recitations')
    : fmt.format(beads.rounds) + ' ' + contentByLang(lang, 'माला', beads.rounds === 1 ? 'mala' : 'malas', beads.rounds === 1 ? 'माळ' : 'माळा');
  // The banner shows the last practice and its count, but nothing is counted on
  // Home. The banner body is one door into the Japmala section (owner's
  // direction, 19 Nov 2026): choosing and counting happen in the section itself.
  const openSection = () =>
    navigation.navigate('CategoryList', { categoryId: hymn ? 'stotram' : 'japam', practice: true });
  // The round chevron is a resume shortcut (owner's direction, 8 Dec 2026): it
  // reopens the last visited jap — the JapamCounter for a mantra, or the stotram
  // reader for a hymn — exactly what the banner previews. The section list is
  // pushed underneath first, so Back from the resumed jap lands on the Japmala
  // listing (then Back again to Home) rather than jumping straight to Home.
  const openLast = () => {
    openSection();
    if (hymn) {
      if (navigateReadingLink(navigation, hymn.id)) return;
      // Resume where the user left off, not verse 0 — otherwise opening the hymn
      // and auto-saving would overwrite their saved position (same resume rule as
      // the section's own listing cards).
      const progress = getProgress(hymn.id);
      if (progress) {
        navigateToProgress(navigation, progress);
        return;
      }
      const entry = library.find((e) => e.id === hymn.id);
      if (entry) navigateToEntryStart(navigation, entry);
      return;
    }
    navigation.navigate('JapamCounter', { mantraId });
  };
  return (
    <View testID="home-japa-banner" style={styles.banner}>
      {/* The painting keeps its own proportions: its frame is as tall as the banner,
          as wide as that height needs (never narrower than the banner) and pinned to
          the left, so a taller banner crops the sky on the right instead of
          stretching Hanuman ji. */}
      <View testID="home-japa-art" pointerEvents="none" style={styles.artFrame}>
        <Image
          source={require('../../../assets/home-readings/ananta-jap.jpg')}
          resizeMode="cover"
          style={styles.artwork}
          accessible={false}
          accessibilityIgnoresInvertColors
        />
      </View>
      <Pressable
        testID="home-japa-choose"
        accessibilityRole="button"
        accessibilityLabel={
          pick(lang, { hi: 'जपमाला खोलें', en: 'Open Japmala', gu: 'જપમાળા ખોલો', kn: 'ಜಪಮಾಲೆ ತೆರೆಯಿರಿ', mr: 'जपमाळ उघडा', te: 'జపమాల తెరవండి' }) + ' · ' + title
        }
        accessibilityValue={{ text: fmt.format(count) + ' ' + stat }}
        style={({ pressed }) => [styles.door, pressed && styles.pressed]}
        onPressIn={() => press.beginTilePress(openSection)}
        onPressOut={press.finishTilePress}
        onPress={() => press.activateTile(openSection)}
      >
        <View style={styles.info}>
          <Text style={{ fontFamily, fontSize: 21, lineHeight: 35, color: '#782b1a' }}>{label}</Text>
          <Text style={{ fontFamily, fontSize: 14, lineHeight: 24, color: '#873c15' }}>{title}</Text>
          <View style={styles.count}>
            {!hymn && fontScale <= 1.2 ? (
              <Svg width={92} height={34} viewBox="-3 -2 179 68" accessible={false}>
                <Defs>
                  <SvgGradient id="japGold" x1="0%" y1="0%" x2="70%" y2="100%">
                    <Stop offset="0" stopColor="#af4a16" />
                    <Stop offset="0.4" stopColor="#ffc550" />
                    <Stop offset="1" stopColor="#aa4619" />
                  </SvgGradient>
                </Defs>
                <Path d={curve} stroke="#954819" fill="none" strokeWidth={6.4} />
                <Path d={curve} stroke="url(#japGold)" fill="none" strokeWidth={4.7} />
                {count > 0 && (
                  <Path
                    d={curve}
                    stroke="#c44e14"
                    fill="none"
                    strokeWidth={4}
                    strokeDasharray={[(count / JAPAM_BEADS_PER_ROUND) * loopLength, 1000]}
                    strokeLinecap="round"
                  />
                )}
                <Path
                  d={curve}
                  stroke="#ffda75"
                  fill="none"
                  strokeWidth={7}
                  strokeLinecap="round"
                  strokeDasharray={[0.05, loopLength + 1]}
                  strokeDashoffset={(-count / JAPAM_BEADS_PER_ROUND) * loopLength}
                />
                {[count, JAPAM_BEADS_PER_ROUND].map((n, i) => (
                  <SvgText
                    key={i}
                    x={i ? 131 : 41}
                    y={41}
                    fontSize={26}
                    fontFamily={fontFamily}
                    textAnchor="middle"
                    fill="#762b12"
                  >
                    {fmt.format(n)}
                  </SvgText>
                ))}
              </Svg>
            ) : (
              <Text style={{ fontFamily, color: '#762b12' }}>
                {fmt.format(count)}
                {hymn ? '' : ' / ' + fmt.format(108)}
              </Text>
            )}
            <Text style={{ fontFamily, fontSize: 12, color: '#694324' }}>{stat}</Text>
          </View>
        </View>
      </Pressable>
      {/* The round chevron is its own button: it resumes the last visited jap,
          while the banner body opens the section list. */}
      <Pressable
        testID="home-japa-resume"
        accessibilityRole="button"
        accessibilityLabel={
          pick(lang, {
            hi: 'अंतिम जप जारी रखें',
            en: 'Resume last jap',
            gu: 'છેલ્લો જપ ચાલુ રાખો',
            kn: 'ಕೊನೆಯ ಜಪ ಮುಂದುವರಿಸಿ',
            mr: 'शेवटचा जप पुढे सुरू ठेवा',
            te: 'చివరి జపం కొనసాగించండి',
          }) +
          ' · ' +
          title
        }
        style={({ pressed }) => [styles.open, pressed && styles.pressed]}
        onPressIn={() => press.beginTilePress(openLast)}
        onPressOut={press.finishTilePress}
        onPress={() => press.activateTile(openLast)}
      >
        <AppIcon name="next" size={22} color="#fff5d9" />
      </Pressable>
    </View>
  );
}
const styles = StyleSheet.create({
  banner: {
    minHeight: 100,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#d69a58',
    borderRadius: 18,
    backgroundColor: '#fff0d2',
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
  },
  // Keep foreground spacing off the frame so the image fills its entire inner bounds.
  artFrame: { position: 'absolute', left: 0, top: 0, bottom: 0, aspectRatio: JAPMALA_ART_RATIO, minWidth: '100%' },
  artwork: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  door: { flex: 1, minHeight: 98, flexDirection: 'row', alignItems: 'center' },
  info: { marginLeft: '28%', flex: 1, minWidth: 0, paddingLeft: 3, paddingVertical: 2, justifyContent: 'center' },
  count: { minHeight: 36, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 5 },
  pressed: { opacity: 0.8 },
  open: {
    width: 44,
    height: 44,
    marginRight: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ba521a',
    borderColor: '#eeb85a',
    borderWidth: 2,
    borderRadius: 22,
  },
});

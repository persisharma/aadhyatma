import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import CategoryCard from '@/components/CategoryCard';
import { HOME_COVER_GAP, homeCoverWidth } from '@/components/launcherTile';
import { useTilePress } from '@/contexts/TilePressContext';
import { useGitaLanguage } from '@/data/gita/language';
import { useBirthProfileRoster } from '@/panchang/useKundali';
import { useTheme } from '@/theme/ThemeContext';
import { titleFontByLang } from '@/utils/langType';
import { contentByLang, pick } from '@/utils/localize';

const covers = {
  rashifal: require('@assets/jyotish-landing/rashifal.webp'),
  kundali: require('@assets/jyotish-landing/kundali.webp'),
  jyotish: require('@assets/jyotish-landing/hero.webp'),
};

type Props = {
  width: number;
  largeText: boolean;
  launcherHeight: number;
  onRashifal: () => void;
  onKundali: () => void;
  onAll: () => void;
};

export default function HomeJyotishRow({ width, largeText, launcherHeight, onRashifal, onKundali, onAll }: Props) {
  const { colors, radii, spacing } = useTheme();
  const { lang } = useGitaLanguage();
  const press = useTilePress();
  // Subscribe only to roster changes. Home never calculates a chart or displays personal details.
  const { hydrated, error, roster } = useBirthProfileRoster();
  const tileWidth = homeCoverWidth(width, largeText);
  const kundali = !hydrated || error
    ? ['कुंडली', 'Kundali']
    : roster.people.length ? ['कुंडली देखें', 'Open Kundali'] : ['कुंडली बनाएँ', 'Create Kundali'];
  const all = contentByLang(lang, 'सभी ज्योतिष सेवाएँ', 'All Jyotish tools');

  function handlers(open: () => void) {
    return {
      onPressIn: () => press.beginTilePress(open),
      onPressOut: press.finishTilePress,
      onPress: () => press.activateTile(open),
    };
  }

  function tile(key: keyof typeof covers, hi: string, en: string, open: () => void) {
    const w = tileWidth - 2;
    const h = launcherHeight - 2;
    const borderRadius = radii.lg - 1;
    // The wider 2:1 landscape has its temple on the right, at the prototype’s 78% focal point.
    const overflow = key === 'jyotish' ? Math.max(0, h * 2 - w) : 0;
    return (
      <View style={{ width: tileWidth }}>
        <CategoryCard
          variant="launcher"
          status="active"
          testID={`home-${key}`}
          nameHi={hi}
          nameEn={en}
          accessibilityLabel={contentByLang(lang, hi, en)}
          launcherHeight={launcherHeight}
          launcherLabelLines={0}
          icon={
            <View style={{ width: w, height: h, borderRadius, overflow: 'hidden' }}>
              <Image
                accessible={false}
                source={covers[key]}
                resizeMode="cover"
                fadeDuration={0}
                style={{ width: w + overflow, height: h, marginLeft: -overflow * 0.78 }}
              />
            </View>
          }
          {...handlers(open)}
        />
      </View>
    );
  }

  return (
    <View style={{ marginTop: spacing.md }}>
      {largeText && (
        <View style={styles.heading}>
          <Text accessibilityRole="header" style={{ fontFamily: titleFontByLang(lang), color: colors.ink, fontSize: 19 }}>
            {contentByLang(lang, 'ज्योतिष', 'Jyotish')}
          </Text>
          <Pressable testID="home-jyotish" accessibilityRole="button" accessibilityLabel={all} style={styles.link} {...handlers(onAll)}>
            <Text style={{ fontFamily: titleFontByLang(lang), color: colors.saffronDeep, fontSize: 15 }}>
              {pick(lang, { hi: 'सभी देखें', en: 'View all', gu: 'બધાં જુઓ', kn: 'ಎಲ್ಲವನ್ನೂ ನೋಡಿ', mr: 'सर्व पाहा', te: 'అన్నీ చూడండి' })}
            </Text>
          </Pressable>
        </View>
      )}
      <View style={styles.row}>
        {tile('rashifal', 'आज का राशिफल', 'Daily Rashifal', onRashifal)}
        {tile('kundali', kundali[0], kundali[1], onKundali)}
        {!largeText && tile('jyotish', 'सभी ज्योतिष सेवाएँ', 'All Jyotish tools', onAll)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: HOME_COVER_GAP },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', marginBottom: 4 },
  link: { minHeight: 44, justifyContent: 'center' },
});

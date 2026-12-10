import DeityIcon from '@/components/DeityIcon';
import StoryIcon from '@/components/StoryIcon';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import { fontFamilies } from '@/theme/typography';
import { useGitaLanguage } from '@/data/gita/language';
import { contentByLang, pick } from '@/utils/localize';
import { deities, type DeityIconKey } from '@/data/deities';
import type { Deity } from '@/data/texts';
import { AUDIO_TRACKS, type AudioTrack } from '@/data/audio/tracks';
import { hasRealAudio } from '@assets/audio-library';
import { useAudioPlayerContext } from '@/contexts/AudioPlayerContext';
import TrackCard from '@/components/audio/TrackCard';
import { useTourTarget } from '@/components/tour/tourTargets';
import SettingsGearButton from '@/components/SettingsGearButton';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AudioStackParamList } from '@/navigation/types';
import ListCard, { CARD_TITLE_SIZES, CardThumb, CardTitles } from '@/components/ListCard';
import CategoryIcon from '@/components/CategoryIcon';
import { orderTitlesByLanguage } from '@/utils/titleByLanguage';
import { bhajanShelfEntries } from '@/data/bhajan/shelf';

export default function AudioLibraryScreen() {
  const { colors, spacing, typography } = useTheme();
  const { lang } = useGitaLanguage();
  const { currentTrack, isPlaying, playTrack, prefetchTrack, openNowPlaying } = useAudioPlayerContext();
  const navigation = useNavigation<NativeStackNavigationProp<AudioStackParamList>>();
  // Bhajan text shelf (design.md §34.1): the door shows only once at least one
  // verified bhajan is registered — never an empty shelf.
  const bhajanTextCount = useMemo(() => bhajanShelfEntries().length, []);
  const [filter, setFilter] = useState<Deity | null>(null);
  // Feature-tour anchor for the Bhajan "inside" step (design.md §47).
  const bhajanInsideRef = useTourTarget('bhajanInside');

  // Only tracks with a real recording are shown — nothing surfaces without audio.
  const available = useMemo(() => AUDIO_TRACKS.filter((t) => hasRealAudio(t.id)), []);

  // Deities that have an available track, in the canonical deities.ts order.
  const presentDeities = useMemo(() => {
    const have = new Set(available.map((t) => t.deity).filter(Boolean) as Deity[]);
    return deities.filter((d) => have.has(d.id));
  }, [available]);

  const matches = (t: AudioTrack) => !filter || t.deity === filter;
  const recitations = available.filter((t) => t.kind === 'recitation' && matches(t));
  const standalone = available.filter((t) => t.kind === 'standalone' && matches(t));

  const titleLabel = pick(lang, { hi: 'भजन', en: 'Bhajan', gu: 'ભજન', kn: 'ಭಜನೆ', mr: 'भजन', te: 'భజన' });
  const allLabel = pick(lang, { hi: 'सभी', en: 'All', gu: 'બધા', kn: 'ಎಲ್ಲಾ', mr: 'सर्व', te: 'అన్నీ' });

  const play = (t: AudioTrack) => {
    // The active deity filter is the queue: next and auto-advance stay within it.
    playTrack(t, { deity: filter });
    openNowPlaying();
  };

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[colors.parchmentHighlight, colors.parchmentGradientEnd]}
        style={StyleSheet.absoluteFill}
      />
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.safe}>
        {/* Header — dedicated tab root, so a centered title (no back chevron) */}
        <View style={[styles.titleBar, { paddingHorizontal: spacing.screenGutter }]}>
          <Text style={[styles.screenTitle, { color: colors.ink, fontFamily: typography.readerTitle.fontFamily }]}>
            {titleLabel}
          </Text>
          <SettingsGearButton testID="bhajan-settings" size={22} style={[styles.titleGear, { right: spacing.screenGutter - 5 }]} />
        </View>

        <ScrollView
          contentContainerStyle={{ paddingBottom: 150 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Deity filter — circular avatars; tap to filter, saffron ring marks the active one */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: spacing.screenGutter, gap: 16, paddingVertical: 6 }}
          >
            <DeityChip label={allLabel} selected={filter === null} onPress={() => setFilter(null)} />
            {presentDeities.map((d) => (
              <DeityChip
                key={d.id}
                iconKey={d.iconKey}
                label={contentByLang(lang, d.nameHi, d.nameEn)}
                selected={filter === d.id}
                onPress={() => setFilter((cur) => (cur === d.id ? null : d.id))}
              />
            ))}
          </ScrollView>

          <View ref={bhajanInsideRef} collapsable={false} style={{ paddingHorizontal: spacing.screenGutter, gap: 12 }}>
            {bhajanTextCount > 0 && (
              <>
                <SectionHeading hi="भजन पढ़ें" en="Read" />
                <BhajanShelfDoor count={bhajanTextCount} onPress={() => navigation.navigate('BhajanList')} />
              </>
            )}

            {currentTrack && (
              <>
                <SectionHeading hi="जारी रखें" en="Continue listening" />
                <TrackCard track={currentTrack} playing={isPlaying} onPress={openNowPlaying} />
              </>
            )}

            {recitations.length > 0 && (
              <>
                <SectionHeading hi="पाठ" en="Recitations" />
                {recitations.map((t) => (
                  <TrackCard
                    key={t.id}
                    track={t}
                    playing={currentTrack?.id === t.id && isPlaying}
                    onPressIn={() => prefetchTrack(t)}
                    onPress={() => play(t)}
                  />
                ))}
              </>
            )}

            {standalone.length > 0 && (
              <>
                <SectionHeading hi="भजन व आरती" en="Bhajans & Aartis" />
                {standalone.map((t) => (
                  <TrackCard
                    key={t.id}
                    track={t}
                    playing={currentTrack?.id === t.id && isPlaying}
                    onPressIn={() => prefetchTrack(t)}
                    onPress={() => play(t)}
                  />
                ))}
              </>
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

/** The door into the bhajan text shelf — the shared regular ListCard (design.md §8). */
function BhajanShelfDoor({ count, onPress }: { count: number; onPress: () => void }) {
  const { lang } = useGitaLanguage();
  const { primary, secondary } = orderTitlesByLanguage(lang, 'भजन संग्रह', 'Bhajan Lyrics', CARD_TITLE_SIZES);
  const meta = pick(lang, {
    hi: `${count} भजन · अर्थ सहित`,
    en: `${count} bhajans · with meaning`,
    gu: `${count} ભજન · અર્થ સહિત`,
    kn: `${count} ಭಜನೆಗಳು · ಅರ್ಥ ಸಹಿತ`,
    mr: `${count} भजने · अर्थासह`,
    te: `${count} భజనలు · అర్థంతో`,
  });
  return (
    <ListCard
      onPress={onPress}
      testID="bhajan-shelf-door"
      accessibilityLabel={`Bhajan Lyrics. ${count} bhajans with meaning. Tap to open.`}
      style={styles.inList}
      leading={
        <CardThumb>
          <CategoryIcon iconKey="bhajan" />
        </CardThumb>
      }
    >
      <CardTitles primary={primary} secondary={secondary} meta={meta} />
    </ListCard>
  );
}

/** Deity attributes match the catalog artwork; the saffron ring marks selection. */
function DeityChip({
  iconKey,
  label,
  selected,
  onPress,
}: {
  iconKey?: DeityIconKey;
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors, radii } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [styles.chip, pressed && { opacity: 0.7 }]}
    >
      <View
        style={[
          styles.chipRing,
          {
            borderRadius: radii.pill,
            borderColor: selected ? colors.saffron : 'transparent',
            backgroundColor: selected ? colors.saffronTint : 'transparent',
          },
        ]}
      >
        <LinearGradient
          colors={[colors.cardThumbActiveFrom, colors.cardThumbActiveTo]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.chipDisc, { borderRadius: radii.pill }]}
        >
          {iconKey
            ? <DeityIcon iconKey={iconKey} />
            : <StoryIcon name="stotram" size={36} />}
        </LinearGradient>
      </View>
      <Text
        numberOfLines={1}
        style={[
          styles.chipLabel,
          {
            color: selected ? colors.saffronDeep : colors.inkMuted,
            fontFamily: fontFamilies.devanagari,
          },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** Bilingual section heading in the design.md "देवता · By Deity" style. */
function SectionHeading({ hi, en }: { hi: string; en: string }) {
  const { colors } = useTheme();
  return (
    <Text style={[styles.heading, { color: colors.ink, fontFamily: fontFamilies.devanagariBold }]}>
      {hi}
      <Text style={{ color: colors.inkMuted, fontFamily: fontFamilies.latinItalic, fontStyle: 'italic', fontSize: 13 }}>
        {'  ·  '}
        {en}
      </Text>
    </Text>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1 },
  titleBar: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  screenTitle: { fontSize: 22, includeFontPadding: false },
  // Out of flow so the title stays centred; a full 44pt target at the trailing edge.
  titleGear: { position: 'absolute', top: 0, bottom: 0, width: 44, height: undefined },
  chip: {
    alignItems: 'center',
    width: 64,
  },
  chipRing: {
    padding: 3,
    borderWidth: 2,
  },
  chipDisc: {
    width: 54,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipLabel: {
    fontSize: 11,
    marginTop: 6,
    textAlign: 'center',
    includeFontPadding: false,
  },
  inList: { marginBottom: 0 },
  heading: {
    fontSize: 15,
    marginTop: 16,
    marginBottom: 2,
    includeFontPadding: false,
  },
});

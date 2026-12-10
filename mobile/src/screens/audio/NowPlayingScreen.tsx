import AppIcon, { type AppIconName } from '@/components/AppIcon';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import { fontFamilies } from '@/theme/typography';
import { useGitaLanguage } from '@/data/gita/language';
import { contentByLang, pick } from '@/utils/localize';
import { getDeityMeta } from '@/data/deities';
import DeityIcon from '@/components/DeityIcon';
import { SKIP_SECONDS, useAudioPlayerContext, useAudioPosition } from '@/contexts/AudioPlayerContext';
import { nowPlayingLabels, playbackNoticeText, retryLabel } from '@/components/audio/audioCopy';
import { audioControlLabels, nextRate, nextSleepMinutes, rateLabel, seekSeconds, sleepMinutesLeft } from '@/components/audio/audioControls';
import { scriptBodyFont } from '@/utils/langType';

function fmt(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

/**
 * Full-screen now-playing surface. Mounted once at the app root and shown when
 * `nowPlayingOpen` is set (by tapping the mini-player), so it overlays any
 * tab/stack without navigation plumbing.
 */
export default function NowPlayingScreen() {
  const { colors, radii, typography } = useTheme();
  const { lang } = useGitaLanguage();
  const {
    currentTrack,
    nowPlayingOpen,
    isPlaying,
    isBuffering,
    playbackNotice,
    durationSec,
    isLooping,
    togglePlay,
    seekTo,
    skipBy,
    skipToNext,
    skipToPrevious,
    toggleLoop,
    closeNowPlaying,
    retryPlayback,
    rate,
    setRate,
    sleepTimerEndsAt,
    setSleepTimer,
  } = useAudioPlayerContext();
  const positionSec = useAudioPosition();

  const [barWidth, setBarWidth] = useState(0);
  // Draggable seek (W17): while a finger is down the bar follows it locally and the
  // player is asked to seek once, on release — never per move event.
  const [dragSec, setDragSec] = useState<number | null>(null);

  // This is an absolute-fill view at the app root, not a route, so Android's
  // hardware Back would otherwise act on the hidden screen underneath. Subscribed
  // only while the surface is showing; the newest handler runs first, so this
  // one wins over the navigator's and consumes the press.
  const showing = nowPlayingOpen && !!currentTrack;
  useEffect(() => {
    if (!showing) return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      closeNowPlaying();
      return true;
    });
    return () => sub.remove();
  }, [showing, closeNowPlaying]);

  if (!showing) return null;

  const deity = currentTrack.deity ? getDeityMeta(currentTrack.deity) : undefined;
  const title = contentByLang(lang, currentTrack.titleHi, currentTrack.titleEn);
  const label = currentTrack.artistEn ?? (currentTrack.kind === 'recitation' ? 'Recitation' : 'Bhajan');
  const subtitle = deity ? `${label} · ${deity.nameEn}` : label;
  const shownSec = dragSec ?? positionSec;
  const progress = durationSec > 0 ? Math.min(1, shownSec / durationSec) : 0;
  const minutesLeft = sleepMinutesLeft(sleepTimerEndsAt, Date.now());
  const controlA11y = audioControlLabels(lang, rate, minutesLeft);

  const a11y = nowPlayingLabels(lang, SKIP_SECONDS);
  const headerLabel = pick(lang, { hi: 'अभी बज रहा है', en: 'Now Playing', gu: 'હમણાં વાગે છે', kn: 'ಈಗ ಪ್ಲೇ ಆಗುತ್ತಿದೆ', mr: 'आता वाजत आहे', te: 'ఇప్పుడు ప్లే అవుతోంది' });

  return (
    <View style={[styles.root, { backgroundColor: colors.parchment }]}>
      <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={styles.safe}>
        {/* Header */}
        <View style={styles.header}>
          <Pressable
            onPress={closeNowPlaying}
            accessibilityRole="button"
            accessibilityLabel={a11y.minimize}
            hitSlop={16}
            style={({ pressed }) => [
              styles.headerBtn,
              { backgroundColor: colors.parchmentSoft, borderColor: colors.divider },
              pressed && { opacity: 0.6 },
            ]}
          >
            {/* A down caret, not ✕: here it only minimises. ✕ is the mini-player's stop-and-close. */}
            <AppIcon name="caretDown" size={22} color={colors.iconInk} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.inkMuted, fontFamily: typography.swipeHint.fontFamily }]}>
            {headerLabel}
          </Text>
          <View style={styles.headerBtn} />
        </View>

        <ScrollView
          testID="now-playing-scroll"
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Artwork */}
          <View style={styles.artworkWrap}>
            <View
              style={[
                styles.artwork,
                { backgroundColor: colors.parchmentSoft, borderColor: colors.divider, borderRadius: radii.lg },
              ]}
            >
              <DeityIcon iconKey={deity?.iconKey} size={150} />
            </View>
          </View>

          {/* Title */}
          <Text style={[styles.title, { color: colors.ink, fontFamily: typography.readerTitle.fontFamily }]}>
            {title}
          </Text>
          <Text style={[styles.subtitle, { color: colors.inkMuted, fontFamily: typography.cardLatin.fontFamily }]}>
            {subtitle}
          </Text>

          {/* Seek bar */}
          <View style={styles.seekBlock}>
            <View
              testID="now-playing-seek"
              onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}
              // The bar owns the touch from finger-down, so a drag scrubs instead of
              // scrolling the sheet; a tap is a grant followed by a release.
              onStartShouldSetResponder={() => barWidth > 0 && durationSec > 0}
              onMoveShouldSetResponder={() => barWidth > 0 && durationSec > 0}
              onResponderTerminationRequest={() => false}
              onResponderGrant={(e) => setDragSec(seekSeconds(e.nativeEvent.locationX, barWidth, durationSec))}
              onResponderMove={(e) => setDragSec(seekSeconds(e.nativeEvent.locationX, barWidth, durationSec))}
              onResponderRelease={(e) => {
                seekTo(seekSeconds(e.nativeEvent.locationX, barWidth, durationSec));
                setDragSec(null);
              }}
              onResponderTerminate={() => setDragSec(null)}
              accessible
              accessibilityRole="adjustable"
              accessibilityLabel={a11y.seek}
              accessibilityValue={{ min: 0, max: Math.round(durationSec), now: Math.round(shownSec), text: `${fmt(shownSec)} / ${fmt(durationSec)}` }}
              accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
              onAccessibilityAction={(e) => skipBy(e.nativeEvent.actionName === 'increment' ? SKIP_SECONDS : -SKIP_SECONDS)}
              style={styles.seekHit}
            >
              <View style={[styles.seekTrack, { backgroundColor: colors.divider }]}>
                <View style={[styles.seekFill, { backgroundColor: colors.saffron, width: `${progress * 100}%` }]} />
              </View>
              <View
                pointerEvents="none"
                style={[styles.seekThumb, { left: `${progress * 100}%`, backgroundColor: colors.saffron, borderColor: colors.parchment },
                  dragSec !== null && styles.seekThumbActive]}
              />
            </View>
            <View style={styles.timeRow}>
              <Text style={[styles.time, { color: colors.inkSoft, fontFamily: fontFamilies.latinSemiBold }]}>
                {fmt(shownSec)}
              </Text>
              <Text style={[styles.time, { color: colors.inkSoft, fontFamily: fontFamilies.latinSemiBold }]}>
                {fmt(durationSec)}
              </Text>
            </View>
          </View>

          {/* Why nothing is playing: no audio yet, or the load stalled (offline / CDN down). */}
          {playbackNotice ? (
            <View style={styles.notice} accessibilityLiveRegion="polite">
              <Text style={[styles.noticeText, { color: colors.inkSoft, fontFamily: typography.cardLatin.fontFamily }]}>
                {playbackNoticeText(lang, playbackNotice)}
              </Text>
              {playbackNotice === 'loadFailed' ? (
                <Pressable
                  testID="now-playing-retry"
                  onPress={retryPlayback}
                  accessibilityRole="button"
                  accessibilityLabel={retryLabel(lang)}
                  style={({ pressed }) => [
                    styles.retryBtn,
                    { backgroundColor: colors.saffron, borderColor: colors.saffronDeep, borderRadius: radii.pill },
                    pressed && { opacity: 0.85 },
                  ]}
                >
                  <Text style={[styles.retryText, { color: colors.onPrimary }]}>{retryLabel(lang)}</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {/* Transport controls */}
          <View style={styles.controls}>
            <ControlButton label={`−${SKIP_SECONDS}`} small onPress={() => skipBy(-SKIP_SECONDS)} color={colors.inkSoft} a11y={a11y.rewind} />
            <ControlButton icon="previous" onPress={skipToPrevious} color={colors.inkSoft} a11y={a11y.previous} />
            <Pressable
              onPress={togglePlay}
              disabled={isBuffering}
              accessibilityRole="button"
              accessibilityState={{ busy: isBuffering }}
              accessibilityLabel={isBuffering ? 'Loading' : isPlaying ? 'Pause' : 'Play'}
              style={({ pressed }) => [
                styles.playBtn,
                { backgroundColor: colors.saffron, borderColor: colors.saffronDeep, borderRadius: radii.pill },
                pressed && { opacity: 0.85 },
              ]}
            >
              {isBuffering ? (
                <ActivityIndicator size="small" color={colors.onPrimary} />
              ) : (
                <AppIcon name={isPlaying ? "pause" : "play"} size={32} color={colors.onPrimary} weight="fill" />
              )}
            </Pressable>
            <ControlButton icon="skip" onPress={skipToNext} color={colors.inkSoft} a11y={a11y.next} />
            <ControlButton label={`+${SKIP_SECONDS}`} small onPress={() => skipBy(SKIP_SECONDS)} color={colors.inkSoft} a11y={a11y.forward} />
          </View>

          {/* Secondary row: speed · loop (kept for mantra japa) · sleep timer */}
          <View style={styles.secondaryRow}>
            <Pressable
              testID="now-playing-speed"
              onPress={() => setRate(nextRate(rate))}
              accessibilityRole="button"
              accessibilityLabel={controlA11y.speed}
              hitSlop={8}
              style={({ pressed }) => [
                styles.chip,
                { borderColor: rate !== 1 ? colors.saffronDeep : colors.divider, borderRadius: radii.md },
                pressed && { opacity: 0.7 },
              ]}
            >
              <Text style={[styles.chipText, { color: rate !== 1 ? colors.saffronDeep : colors.iconInk, fontFamily: fontFamilies.latinSemiBold }]}>
                {rateLabel(rate)}
              </Text>
            </Pressable>
            <Pressable
              onPress={toggleLoop}
              accessibilityRole="button"
              accessibilityState={{ selected: isLooping }}
              accessibilityLabel={a11y.loop}
              hitSlop={8}
              style={({ pressed }) => [
                styles.loopBtn,
                {
                  borderColor: isLooping ? colors.saffronDeep : colors.divider,
                  backgroundColor: isLooping ? colors.saffron : 'transparent',
                  borderRadius: radii.md,
                },
                pressed && { opacity: 0.7 },
              ]}
            >
              <AppIcon name="repeat" size={18} color={isLooping ? colors.onPrimary : colors.iconInk} />
            </Pressable>
            <Pressable
              testID="now-playing-sleep"
              onPress={() => setSleepTimer(nextSleepMinutes(minutesLeft))}
              accessibilityRole="button"
              accessibilityState={{ selected: minutesLeft !== null }}
              accessibilityLabel={controlA11y.sleep}
              hitSlop={8}
              style={({ pressed }) => [
                styles.chip,
                {
                  borderColor: minutesLeft !== null ? colors.saffronDeep : colors.divider,
                  backgroundColor: minutesLeft !== null ? colors.saffronTint : 'transparent',
                  borderRadius: radii.md,
                },
                pressed && { opacity: 0.7 },
              ]}
            >
              <AppIcon name="moon" size={16} color={minutesLeft !== null ? colors.saffronDeep : colors.iconInk} />
              <Text numberOfLines={1} style={[styles.chipText, { color: minutesLeft !== null ? colors.saffronDeep : colors.iconInk, fontFamily: scriptBodyFont(lang, fontFamilies.latinSemiBold) }]}>
                {controlA11y.sleepText}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

function ControlButton({
  label,
  icon,
  onPress,
  color,
  small,
  a11y,
}: {
  label?: string;
  icon?: AppIconName;
  onPress: () => void;
  color: string;
  small?: boolean;
  a11y: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      hitSlop={10}
      style={({ pressed }) => [styles.ctrl, pressed && { opacity: 0.6 }]}
    >
      {icon ? <AppIcon name={icon} size={26} color={color} weight="fill" /> : <Text style={[small ? styles.ctrlGlyphSmall : styles.ctrlGlyph, { color }]}>{label}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFillObject, zIndex: 20, elevation: 20 },
  safe: { flex: 1, paddingHorizontal: 28 },
  scroll: { flex: 1, minHeight: 0 },
  scrollContent: { paddingBottom: 24 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  headerBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'transparent' },
  headerGlyph: { fontSize: 24, includeFontPadding: false },
  headerTitle: { fontSize: 13, letterSpacing: 0.5, textTransform: 'uppercase' },
  artworkWrap: { alignItems: 'center', marginTop: 24, marginBottom: 28 },
  artwork: { width: 220, height: 220, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 26, textAlign: 'center', includeFontPadding: false },
  subtitle: { fontSize: 14, textAlign: 'center', marginTop: 6 },
  seekBlock: { marginTop: 12 },
  // 44pt tall target around the 4pt track (design.md §12); the thumb is centred on it.
  seekHit: { height: 44, justifyContent: 'center' },
  seekThumb: { position: 'absolute', top: 15, width: 14, height: 14, marginLeft: -7, borderRadius: 7, borderWidth: 2 },
  seekThumbActive: { top: 12, width: 20, height: 20, marginLeft: -10, borderRadius: 10 },
  seekTrack: { height: 4, borderRadius: 2, overflow: 'hidden' },
  seekFill: { height: 4, borderRadius: 2 },
  timeRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  time: { fontSize: 15, includeFontPadding: false },
  notice: { alignItems: 'center', marginTop: 20, gap: 10 },
  noticeText: { fontSize: 14, textAlign: 'center', lineHeight: 21 },
  retryBtn: { minHeight: 44, paddingHorizontal: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  retryText: { fontSize: 15, fontWeight: '700' },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 28, paddingHorizontal: 4 },
  ctrl: { minWidth: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  ctrlGlyph: { fontSize: 22, includeFontPadding: false },
  ctrlGlyphSmall: { fontSize: 13, includeFontPadding: false },
  playBtn: { width: 72, height: 72, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  playGlyph: { fontSize: 24, includeFontPadding: false },
  secondaryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16, marginTop: 32 },
  chip: { minWidth: 64, height: 44, paddingHorizontal: 12, borderWidth: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center' },
  chipText: { fontSize: 14, includeFontPadding: false },
  loopBtn: { width: 44, height: 44, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  loopGlyph: { fontSize: 20, includeFontPadding: false },
});

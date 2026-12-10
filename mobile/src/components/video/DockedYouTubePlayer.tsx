import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { DarshanAction } from '@/components/darshan/DarshanUI';
import ChannelYouTubeFrame from './ChannelYouTubeFrame';
import YoutubePlayer, { PLAYER_STATES, type YoutubeIframeRef } from 'react-native-youtube-iframe';
import { useFocusEffect } from '@react-navigation/native';
import { useTheme } from '@/theme/ThemeContext';
import AppIcon from '@/components/AppIcon';
import { contentByLang, pick } from '@/utils/localize';
import type { Lang } from '@/data/gita/language';
import { claimPlayback, registerStopper } from '@/audio/playbackArbiter';
import { youtubeWatchUrl } from '@/video/videoId';
import type { VideoMapping } from '@/data/video/videoMappings';

/**
 * Docked YouTube fallback player. Renders YouTube's official embed (via
 * react-native-youtube-iframe, which wraps react-native-webview + the IFrame
 * Player API) at the top of a reader while the verses keep scrolling below. It is
 * the ONLY place a video plays — it never routes through background audio, the
 * lock screen, or the audio-only mini-player (RULEBOOK / YouTube embed terms).
 *
 * Why the library (not a hand-rolled WebView): on iOS WKWebView a
 * `loadHTMLString` page gets an opaque origin, so YouTube rejects the embed with
 * error 150/152 even for embeddable videos. react-native-youtube-iframe sets the
 * origin/base-url correctly, which is what makes playback actually work on device.
 * It adds no native module (pure JS over the already-bundled react-native-webview),
 * so it ships via OTA without a new build.
 *
 * Lifecycle contract:
 *  - Mounts only after an explicit "Play video" tap (no autoplay on reader open).
 *  - Claims the playback arbiter on mount, so recorded audio / TTS / japam stop.
 *  - Pauses (never unmounts) when another source claims, when the app leaves the
 *    foreground, and on screen lock; it does NOT auto-resume on return.
 *  - Clears its timers/listeners on unmount.
 */

const LOAD_TIMEOUT_MS = 15000;
// Android only: the first WebView of a process starts Chromium on the main thread
// (docs/engineering/android-anr-audit-2026-11.md §3), a multi-second stall on a
// low-end phone. The stage paints its poster (dark stage + spinner) first and the
// WebView mounts a beat later, so the sheet is on screen before the stall.
const WEBVIEW_MOUNT_DELAY_MS = 150;

type Phase = 'loading' | 'ready' | 'error';

export type DockedYouTubePlayerProps = {
  mapping: Pick<VideoMapping, 'titleHi' | 'titleEn' | 'channel'> & Partial<Pick<VideoMapping, 'spokenLang' | 'videoId'>>;
  /** Stable current-broadcast source when a dedicated temple video is unavailable. */
  channelId?: string;
  onChooseBroadcast?: () => void;
  onReadTempleStory?: () => void;
  broadcast?: boolean;
  onRefreshSource?: () => void;
  uiLang: Lang;
  /** Playback position (seconds) + total duration, for the reader's auto-scroll. Fires ~1×/sec while playing. */
  onProgress?: (currentSec: number, durationSec: number) => void;
  onClose: () => void;
};

function spokenLangLabel(lang: VideoMapping['spokenLang'], uiLang: Lang): string {
  const map: Record<VideoMapping['spokenLang'], { hi: string; en: string; gu: string; kn: string; mr: string; te: string }> = {
    hi: { hi: 'हिन्दी', en: 'Hindi', gu: 'હિન્દી', kn: 'ಹಿಂದಿ', mr: 'हिंदी', te: 'హిందీ' },
    sa: { hi: 'संस्कृत', en: 'Sanskrit', gu: 'સંસ્કૃત', kn: 'ಸಂಸ್ಕೃತ', mr: 'संस्कृत', te: 'సంస్కృతం' },
    en: { hi: 'अंग्रेज़ी', en: 'English', gu: 'અંગ્રેજી', kn: 'ಇಂಗ್ಲಿಷ್', mr: 'इंग्रजी', te: 'ఇంగ్లీష్' },
    gu: { hi: 'गुजराती', en: 'Gujarati', gu: 'ગુજરાતી', kn: 'ಗುಜರಾತಿ', mr: 'गुजराती', te: 'గుజరాతీ' },
    kn: { hi: 'कन्नड़', en: 'Kannada', gu: 'કન્નડ', kn: 'ಕನ್ನಡ', mr: 'कन्नड', te: 'కన్నడ' },
    mr: { hi: 'मराठी', en: 'Marathi', gu: 'મરાઠી', kn: 'ಮರಾಠಿ', mr: 'मराठी', te: 'మరాఠీ' },
    te: { hi: 'तेलुगु', en: 'Telugu', gu: 'તેલુગુ', kn: 'ತೆಲುಗು', mr: 'तेलुगू', te: 'తెలుగు' },
  };
  return pick(uiLang, map[lang]);
}

export default function DockedYouTubePlayer({
  mapping,
  channelId,
  onChooseBroadcast,
  onReadTempleStory,
  broadcast = false,
  onRefreshSource,
  uiLang,
  onProgress,
  onClose,
}: DockedYouTubePlayerProps) {
  const { colors } = useTheme();
  const { width, height: viewportHeight } = useWindowDimensions();
  const playerRef = useRef<YoutubeIframeRef>(null);
  const [phase, setPhase] = useState<Phase>('loading');
  // The user tapped "Play video", so autoplay is the intended, gesture-initiated start.
  const [playing, setPlaying] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [duration, setDuration] = useState(0);
  // Bump to force-remount the player on retry (the lib has no imperative reload).
  const [reloadKey, setReloadKey] = useState(0);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Poster first, WebView after the sheet has painted (Android; see WEBVIEW_MOUNT_DELAY_MS).
  const [webViewMounted, setWebViewMounted] = useState(Platform.OS !== 'android');
  useEffect(() => {
    if (webViewMounted) return undefined;
    const id = setTimeout(() => setWebViewMounted(true), WEBVIEW_MOUNT_DELAY_MS);
    return () => clearTimeout(id);
  }, [webViewMounted]);
  // A failed "open in YouTube" says so, instead of doing nothing.
  const [openFailed, setOpenFailed] = useState(false);

  // 16:9, never below YouTube's 200px minimum embed viewport.
  const playerHeight = Math.max(broadcast && viewportHeight >= 700 ? 240 : 200, Math.round((broadcast ? Math.min(width, 840) : width) * (9 / 16)));

  const clearLoadTimeout = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  // Mirrors `playing` synchronously so the embed's state callback can tell a user resume
  // (claim the session) from a report of playback we already claimed.
  const playingRef = useRef(true);
  const pause = useCallback(() => {
    playingRef.current = false;
    setPlaying(false);
  }, []);
  const play = useCallback(() => {
    // Starting playback re-claims exclusivity, mirroring recorded/tts/japam.
    claimPlayback('youtube');
    playingRef.current = true;
    setPlaying(true);
  }, []);

  // Claim the session as soon as the player opens — the user asked for the video,
  // so any recorded audio / TTS / japam must yield immediately.
  useEffect(() => {
    claimPlayback('youtube');
  }, []);

  // Another source starting silences the video — pause, don't unmount.
  useEffect(() => registerStopper('youtube', pause), [pause]);

  // Leaving the foreground / screen lock pauses playback; never auto-resume.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next !== 'active') pause();
    });
    return () => sub.remove();
  }, [pause]);

  // Leaving this reader (tab switch, or a push onto the stack) pauses playback.
  // AppState alone is not enough: inactive tab stacks stay mounted, so AppState
  // never leaves `active` on a tab switch and the video would keep playing over
  // the next tab. The blur cleanup confines playback to the visible reader; we
  // still never auto-resume on return.
  useFocusEffect(
    useCallback(() => () => pause(), [pause]),
  );

  // Fall out of the spinner into the error card if the player never reports ready.
  const armLoadTimeout = useCallback(() => {
    clearLoadTimeout();
    timeoutRef.current = setTimeout(() => {
      setPhase((p) => (p === 'loading' ? 'error' : p));
    }, LOAD_TIMEOUT_MS);
  }, [clearLoadTimeout]);

  useEffect(() => {
    armLoadTimeout();
    return clearLoadTimeout;
  }, [armLoadTimeout, clearLoadTimeout]);

  const onReady = useCallback(() => {
    clearLoadTimeout();
    setPhase('ready');
  }, [clearLoadTimeout]);

  const onError = useCallback(() => {
    clearLoadTimeout();
    setPhase('error');
  }, [clearLoadTimeout]);

  const onChangeState = useCallback((state: PLAYER_STATES) => {
    if (state === PLAYER_STATES.PLAYING) {
      setPhase('ready');
      // A resume from the embed's own controls (`controls: true`) never passes through
      // `play()`; claim here too, or a bhajan / read-aloud that paused the video keeps
      // playing over it (iOS mixes sessions, audioSession.ts).
      if (!playingRef.current) claimPlayback('youtube');
      playingRef.current = true;
      setPlaying(true);
    } else if (state === PLAYER_STATES.PAUSED || state === PLAYER_STATES.ENDED) {
      playingRef.current = false;
      setPlaying(false);
    }
  }, []);

  // Report progress for the reader's auto-scroll while actually playing.
  useEffect(() => {
    if (phase !== 'ready' || !playing || broadcast) return undefined;
    const id = setInterval(() => {
      const p = playerRef.current;
      if (!p) return;
      Promise.all([p.getCurrentTime(), p.getDuration()])
        .then(([t, d]) => {
          const cur = Number.isFinite(t) ? t : 0;
          const dur = Number.isFinite(d) ? d : 0;
          setElapsed(cur);
          setDuration(dur);
          if (dur > 0 && onProgress) onProgress(cur, dur);
        })
        .catch(() => undefined);
    }, 1000);
    return () => clearInterval(id);
  }, [phase, playing, onProgress, broadcast]);

  const retry = useCallback(() => {
    if (onRefreshSource) { onRefreshSource(); return; }
    setPhase('loading');
    // Retry autoplays the remounted embed, so it claims the session like `play()`.
    claimPlayback('youtube');
    playingRef.current = true;
    setPlaying(true);
    setReloadKey((k) => k + 1);
    armLoadTimeout();
  }, [armLoadTimeout, onRefreshSource]);

  const openInYouTube = useCallback(() => {
    if (!mapping.videoId) return;
    setOpenFailed(false);
    Linking.openURL(youtubeWatchUrl(mapping.videoId)).catch(() => setOpenFailed(true));
  }, [mapping.videoId]);

  const title = contentByLang(uiLang, mapping.titleHi, mapping.titleEn);
  const openLabel = pick(uiLang, {
    hi: 'YouTube में खोलें',
    en: 'Open in YouTube',
    gu: 'YouTube માં ખોલો',
    kn: 'YouTube ನಲ್ಲಿ ತೆರೆ',
    mr: 'YouTube मध्ये उघडा',
    te: 'YouTubeలో తెరవండి',
  });

  return (
    <View style={[styles.wrap, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
      <View style={[styles.stage, { minHeight: playerHeight, height: broadcast && phase === 'error' ? undefined : playerHeight, backgroundColor: colors.videoStage }]}>
        {phase === 'error' ? (
          <ErrorCard
            colors={colors}
            uiLang={uiLang}
            onRetry={retry}
            onOpen={openInYouTube}
            openLabel={openLabel}
            broadcast={broadcast}
            onChooseBroadcast={onChooseBroadcast}
            onReadTempleStory={onReadTempleStory}
          />
        ) : (
          <>
            {!webViewMounted ? <View testID="youtube-poster" style={{ height: playerHeight }} /> : channelId ? <ChannelYouTubeFrame
              key={`${channelId}:${reloadKey}`}
              channelId={channelId}
              height={playerHeight}
              play={playing}
              onReady={onReady}
              onError={onError}
              onChangeState={onChangeState}
            /> : <YoutubePlayer
              key={reloadKey}
              ref={playerRef}
              height={playerHeight}
              play={playing}
              videoId={mapping.videoId}
              onReady={onReady}
              onError={onError}
              onChangeState={onChangeState}
              forceAndroidAutoplay
              initialPlayerParams={{ rel: false, controls: true }}
              webViewProps={{
                allowsInlineMediaPlayback: true,
                allowsFullscreenVideo: true,
                mediaPlaybackRequiresUserAction: false,
              }}
            />}
            {phase === 'loading' && (!broadcast || !webViewMounted) && (
              <View style={styles.loadingOverlay} pointerEvents="none">
                <ActivityIndicator color={colors.onPrimary} />
              </View>
            )}
          </>
        )}
      </View>

      {phase !== 'error' && (
        <View style={[styles.strip, { borderBottomColor: colors.border }]}>
          <Pressable
            onPress={() => (playing ? pause() : play())}
            accessibilityRole="button"
            accessibilityLabel={
              playing
                ? pick(uiLang, { hi: 'रोकें', en: 'Pause', gu: 'થોભો', kn: 'ವಿರಾಮ', mr: 'थांबवा', te: 'పాజ్ చేయండి' })
                : pick(uiLang, { hi: 'चलाएँ', en: 'Play', gu: 'ચલાવો', kn: 'ಪ್ಲೇ', mr: 'प्ले करा', te: 'ప్లే చేయండి' })
            }
            hitSlop={STRIP_SLOP}
            style={[styles.ppBtn, broadcast && styles.broadcastButton, { backgroundColor: colors.saffron }]}
          >
            <AppIcon name={playing ? 'pause' : 'play'} size={13} weight="fill" color={colors.onPrimary} />
          </Pressable>
          <Text style={[styles.time, broadcast && styles.broadcastTime, { color: colors.inkMuted }]} numberOfLines={broadcast ? undefined : 1}>
            {broadcast ? pick(uiLang, { hi: 'मंदिर का प्रसारण', en: 'Temple broadcast', gu: 'મંદિરનું પ્રસારણ', kn: 'ದೇವಾಲಯದ ಪ್ರಸಾರ', mr: 'मंदिराचे प्रसारण', te: 'ఆలయ ప్రసారం' }) : `${fmt(elapsed)} / ${fmt(duration)}`}
          </Text>
          {broadcast && phase === 'loading' && <ActivityIndicator size="small" color={colors.saffron} />}
          <View style={styles.stripSpacer} />
          {!broadcast && <Pressable
            onPress={openInYouTube}
            accessibilityRole="link"
            accessibilityLabel={openLabel}
            hitSlop={STRIP_SLOP}
            style={styles.openBtn}
          >
            <Text style={[styles.openArrow, { color: colors.ink }]}>↗</Text>
          </Pressable>}
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={pick(uiLang, { hi: 'वीडियो बंद करें', en: 'Close video', gu: 'વિડિઓ બંધ કરો', kn: 'ವೀಡಿಯೊ ಮುಚ್ಚಿ', mr: 'व्हिडिओ बंद करा', te: 'వీడియో మూసివేయండి' })}
            hitSlop={STRIP_SLOP}
            style={[styles.closeBtn, broadcast && styles.broadcastButton]}
          >
            <AppIcon name="close" size={15} color={colors.inkMuted} />
          </Pressable>
        </View>
      )}

      {openFailed && (
        <Text testID="youtube-open-failed" accessibilityLiveRegion="polite" style={[styles.openFailed, { color: colors.inkMuted }]}>
          {pick(uiLang, {
            hi: 'YouTube नहीं खुल सका',
            en: 'Couldn’t open YouTube',
            gu: 'YouTube ખૂલી શક્યું નહીં',
            kn: 'YouTube ತೆರೆಯಲಾಗಲಿಲ್ಲ',
            mr: 'YouTube उघडता आले नाही',
            te: 'YouTube తెరవలేకపోయాం',
          })}
        </Text>
      )}

      {phase !== 'error' && !broadcast && (
        <View style={styles.meta}>
          <Text style={[styles.title, { color: colors.ink }]} numberOfLines={1}>
            {title}
          </Text>
          <Text style={[styles.channel, { color: colors.inkMuted }]} numberOfLines={1}>
            {mapping.channel}{mapping.spokenLang ? ` · ${spokenLangLabel(mapping.spokenLang, uiLang)}` : ''}
          </Text>
        </View>
      )}
    </View>
  );
}

function ErrorCard({
  colors,
  uiLang,
  onRetry,
  onOpen,
  openLabel,
  broadcast = false,
  onChooseBroadcast,
  onReadTempleStory,
}: {
  colors: ReturnType<typeof useTheme>['colors'];
  uiLang: Lang;
  onRetry: () => void;
  onOpen: () => void;
  openLabel: string;
  broadcast?: boolean;
  onChooseBroadcast?: () => void;
  onReadTempleStory?: () => void;
}) {
  const { height } = useWindowDimensions();
  const content = (
    <View style={[styles.errCard, broadcast && { flex: undefined }, { backgroundColor: colors.surface }]}>
      <Text style={[styles.errTitle, { color: colors.ink }]}>
        {pick(uiLang, {
          hi: 'यह वीडियो नहीं चल सका',
          en: 'Can’t play this video',
          gu: 'આ વિડિઓ ચલાવી શકાતો નથી',
          kn: 'ಈ ವೀಡಿಯೊ ಪ್ಲೇ ಆಗಲಿಲ್ಲ',
          mr: 'हा व्हिडिओ चालू शकला नाही',
          te: 'ఈ వీడియో ప్లే కాలేదు',
        })}
      </Text>
      <Text style={[styles.errBody, { color: colors.inkMuted }]}>
        {broadcast ? pick(uiLang, { hi: 'प्रसारण अभी नहीं चल सका। फिर प्रयास करें या दूसरे मंदिर के दर्शन देखें।', en: 'The broadcast could not start. Try again or choose another temple.', gu: 'પ્રસારણ શરૂ થઈ શક્યું નથી. ફરી પ્રયાસ કરો અથવા બીજું મંદિર પસંદ કરો.', kn: 'ಪ್ರಸಾರ ಪ್ರಾರಂಭವಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ ಅಥವಾ ಮತ್ತೊಂದು ದೇವಾಲಯ ಆಯ್ಕೆಮಾಡಿ.', mr: 'प्रसारण सुरू होऊ शकले नाही. पुन्हा प्रयत्न करा किंवा दुसरे मंदिर निवडा.', te: 'ప్రసారం ప్రారంభం కాలేదు. మళ్లీ ప్రయత్నించండి లేదా మరో ఆలయాన్ని ఎంచుకోండి.' }) : pick(uiLang, {
          hi: 'आप ऑफ़लाइन हैं या वीडियो हटाया/निजी/प्रतिबंधित हो सकता है।',
          en: 'You’re offline, or the video was removed, made private, or can’t be embedded here.',
          gu: 'તમે ઑફલાઇન છો, અથવા વિડિઓ દૂર/ખાનગી/પ્રતિબંધિત હોઈ શકે છે.',
          kn: 'ನೀವು ಆಫ್‌ಲೈನ್ ಆಗಿದ್ದೀರಿ, ಅಥವಾ ವೀಡಿಯೊ ತೆಗೆದು/ಖಾಸಗಿ/ನಿರ್ಬಂಧಿತ ಆಗಿರಬಹುದು.',
          mr: 'तुम्ही ऑफलाइन आहात, किंवा व्हिडिओ काढला/खासगी/प्रतिबंधित असू शकतो.',
          te: 'మీరు ఆఫ్‌లైన్‌లో ఉన్నారు, లేదా వీడియో తొలగించబడి/ప్రైవేట్/నిరోధితమై ఉండవచ్చు.',
        })}
      </Text>
      <Pressable onPress={onRetry} accessibilityRole="button" style={[styles.retryBtn, { backgroundColor: colors.saffron }]}>
        <AppIcon name="reset" size={15} color={colors.onPrimary} />
        <Text style={[styles.retryText, { color: colors.onPrimary }]}>
          {pick(uiLang, { hi: 'पुनः प्रयास', en: 'Retry', gu: 'ફરી પ્રયાસ', kn: 'ಮರುಪ್ರಯತ್ನ', mr: 'पुन्हा प्रयत्न', te: 'మళ్లీ ప్రయత్నించండి' })}
        </Text>
      </Pressable>
      {broadcast && onReadTempleStory && <DarshanAction
        testID="darshan-read-story" onPress={onReadTempleStory}
        label={pick(uiLang, { hi: 'मंदिर की कथा पढ़ें', en: 'Read temple story', gu: 'મંદિરની કથા વાંચો', kn: 'ದೇವಾಲಯದ ಕಥೆಯನ್ನು ಓದಿ', mr: 'मंदिराची कथा वाचा', te: 'ఆలయ కథ చదవండి' })}
      />}
      {broadcast && onChooseBroadcast && <Pressable onPress={onChooseBroadcast} accessibilityRole="button" style={styles.errOpen}>
        <Text style={[styles.errOpenText, { color: colors.saffronDeep }]}>{pick(uiLang, { hi: 'अन्य मंदिर देखें', en: 'Browse temples', gu: 'બીજાં મંદિરો જુઓ', kn: 'ಇತರ ದೇವಾಲಯಗಳನ್ನು ನೋಡಿ', mr: 'इतर मंदिरे पाहा', te: 'ఇతర ఆలయాలు చూడండి' })}</Text>
      </Pressable>}
      {!broadcast && <Pressable onPress={onOpen} accessibilityRole="link" style={styles.errOpen}>
        <Text style={[styles.errOpenText, { color: colors.saffronDeep }]}>↗ {openLabel}</Text>
      </Pressable>}
    </View>
  );
  return broadcast ? <ScrollView testID="darshan-error-actions" style={{ maxHeight: Math.max(200, height * 0.45) }}>{content}</ScrollView> : content;
}

function fmt(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r < 10 ? '0' : ''}${r}`;
}

/** Brings each 26pt strip control to a 44pt target; the visual size is deliberate (§12). */
const STRIP_SLOP = { top: 9, bottom: 9, left: 9, right: 9 };

const styles = StyleSheet.create({
  wrap: { borderBottomWidth: StyleSheet.hairlineWidth },
  stage: { width: '100%' },
  loadingOverlay: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  // 9 + 26 + 9 = a 44pt-tall strip, so each control's slop stays inside it (§12).
  strip: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 13, paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth },
  ppBtn: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  time: { fontSize: 12, fontStyle: 'italic' },
  broadcastTime: { flexShrink: 1, minWidth: 0 },
  stripSpacer: { flex: 1 },
  openBtn: { minWidth: 26, minHeight: 26, alignItems: 'center', justifyContent: 'center' },
  openArrow: { fontSize: 16, fontWeight: '600' },
  closeBtn: { minWidth: 26, minHeight: 26, alignItems: 'center', justifyContent: 'center' },
  broadcastButton: { minWidth: 48, minHeight: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  openFailed: { fontSize: 13, fontStyle: 'italic', textAlign: 'center', paddingHorizontal: 15, paddingVertical: 6 },
  meta: { paddingHorizontal: 15, paddingTop: 8, paddingBottom: 10 },
  title: { fontSize: 16 },
  channel: { fontSize: 13, fontStyle: 'italic', marginTop: 2 },
  errCard: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 26, paddingVertical: 20, gap: 10 },
  errTitle: { fontSize: 18, fontWeight: '700' },
  errBody: { fontSize: 14, fontStyle: 'italic', textAlign: 'center', lineHeight: 20 },
  retryBtn: { flexDirection: 'row', alignItems: 'center', gap: 7, borderRadius: 12, paddingHorizontal: 22, paddingVertical: 10, marginTop: 4 },
  retryText: { fontSize: 15, fontWeight: '700' },
  errOpen: { paddingVertical: 4 },
  errOpenText: { fontSize: 14, fontWeight: '600' },
});

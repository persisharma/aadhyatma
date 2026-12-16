import React, { useCallback, useEffect, useRef, useState } from 'react';
import { InteractionManager, Linking, Platform, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';
import * as SplashScreen from 'expo-splash-screen';
import * as Notifications from 'expo-notifications';
import { useFonts } from 'expo-font';
import { NotoSerifDevanagari_500Medium } from '@expo-google-fonts/noto-serif-devanagari/500Medium';
import { NotoSerifDevanagari_600SemiBold } from '@expo-google-fonts/noto-serif-devanagari/600SemiBold';
import { CormorantGaramond_400Regular_Italic } from '@expo-google-fonts/cormorant-garamond/400Regular_Italic';
import { CormorantGaramond_500Medium } from '@expo-google-fonts/cormorant-garamond/500Medium';
import { CormorantGaramond_600SemiBold } from '@expo-google-fonts/cormorant-garamond/600SemiBold';
import { CormorantGaramond_600SemiBold_Italic } from '@expo-google-fonts/cormorant-garamond/600SemiBold_Italic';
import { CormorantGaramond_700Bold } from '@expo-google-fonts/cormorant-garamond/700Bold';
import { NotoSerifGujarati_500Medium } from '@expo-google-fonts/noto-serif-gujarati/500Medium';
import { NotoSerifGujarati_600SemiBold } from '@expo-google-fonts/noto-serif-gujarati/600SemiBold';
import { NotoSerifKannada_500Medium } from '@expo-google-fonts/noto-serif-kannada/500Medium';
import { NotoSerifKannada_600SemiBold } from '@expo-google-fonts/noto-serif-kannada/600SemiBold';
import { NotoSerifTelugu_500Medium } from '@expo-google-fonts/noto-serif-telugu/500Medium';
import { NotoSerifTelugu_600SemiBold } from '@expo-google-fonts/noto-serif-telugu/600SemiBold';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { TiroDevanagariSanskrit_400Regular } from '@expo-google-fonts/tiro-devanagari-sanskrit/400Regular';
import { ThemeProvider } from '@/theme/ThemeContext';
import { FontScaleProvider, useFontScale } from '@/contexts/FontScaleContext';
import { GitaLanguageProvider, useGitaLanguage } from '@/data/gita/language';
import { BookmarksProvider } from '@/contexts/BookmarksContext';
import BookmarkSaveToast, { getBookmarkSaveOrigin } from '@/components/BookmarkSaveToast';
import { VratFollowProvider } from '@/contexts/VratFollowContext';
import { MuhuratFollowProvider } from '@/contexts/MuhuratFollowContext';
import { PitruSmaranProvider } from '@/contexts/PitruSmaranContext';
import { DaanLedgerProvider } from '@/contexts/DaanLedgerContext';
import { JapamCounterProvider } from '@/contexts/JapamCounterContext';
import { JapamAlarmsProvider } from '@/contexts/JapamAlarmsContext';
import { registerNativeAlarmForegroundHandler } from '@/notifications/japamAlarmNative';
import { maybeHandleJapamSnoozeResponse } from '@/notifications/japamAlarmScheduler';
import { JAPAM_SNOOZE_ACTION_ID } from '@/notifications/japamAlarms';
import { ReadingProgressProvider } from '@/contexts/ReadingProgressContext';
import { RoutineProvider } from '@/contexts/RoutineContext';
import { SadhanaProvider } from '@/contexts/SadhanaContext';
import { RoutineSheetProvider } from '@/contexts/RoutineSheetProvider';
import { UserActivityProvider } from '@/contexts/UserActivityContext';
import { NewContentProvider } from '@/contexts/NewContentContext';
import {
  NotificationPreferencesProvider,
  configureForegroundNotificationHandler,
} from '@/contexts/NotificationPreferencesContext';
import { PanchangLocationProvider } from '@/contexts/PanchangLocationContext';
import { AudioPlayerProvider } from '@/contexts/AudioPlayerContext';
import { ReadAloudPrefsProvider } from '@/contexts/ReadAloudPrefsContext';
import { ReadAloudProvider } from '@/contexts/ReadAloudContext';
import {
  startTargetFromNotification,
  handleNotificationResponse,
  navigationRef,
} from '@/notifications/deepLink';
import { buildInitialNavigationState, type StartTarget } from '@/navigation/startTarget';
import { preloadPanchangStack } from '@/navigation/lazyPanchangStack';
import { startScreenPrefetch, prioritise } from '@/navigation/screenPrefetch';
import { childRoutes } from '@/navigation/routeGraph';
// Side-effect import: enrols the non-screen warm-ups (search index) with the
// walk. Must be imported before `startScreenPrefetch` runs.
import '@/navigation/dataWarmups';
import LaunchAskHost from '@/components/LaunchAskHost';
import BrandLaunchGate, { BRAND_LAUNCH_REVEAL_ENABLED } from '@/components/BrandLaunchGate';
import LaunchCover from '@/components/LaunchCover';
import UpdateReadyModal from '@/components/UpdateReadyModal';
import FeatureTour from '@/components/FeatureTour';
import WhatsNewModal from '@/components/WhatsNewModal';
import ExploreLaunch from '@/components/explore/ExploreLaunch';
import { readLaunchNotificationResponse, clearLaunchNotificationResponse } from '@/notifications/launchResponse';
import RatingPromptSheet from '@/components/RatingPromptSheet';
import { TourProvider } from '@/contexts/TourContext';
import { RatingPromptProvider } from '@/contexts/RatingPromptContext';
import RoutineCelebrationOverlay from '@/components/RoutineCelebrationOverlay';
import SadhanaCompletionOverlay from '@/components/SadhanaCompletionOverlay';
import VratReminderScheduler from '@/components/VratReminderScheduler';
import MuhuratReminderScheduler from '@/components/MuhuratReminderScheduler';
import FestiveReminderScheduler from '@/components/FestiveReminderScheduler';
import ReturnReminderScheduler from '@/components/ReturnReminderScheduler';
import PitruSmaranReminderScheduler from '@/components/PitruSmaranReminderScheduler';
import JanmaTithiReminderScheduler from '@/components/JanmaTithiReminderScheduler';
import SadhanaReminderScheduler from '@/components/SadhanaReminderScheduler';
import RoutineReminderScheduler from '@/components/RoutineReminderScheduler';
import DailyVerseAngaBridge from '@/components/DailyVerseAngaBridge';
import PushTokenRegistrar from '@/components/PushTokenRegistrar';
import DeviceHeartbeat from '@/components/DeviceHeartbeat';
import AnalyticsFlusher from '@/components/AnalyticsFlusher';
import { emitEvent } from '@/analytics/eventBus';
import { deriveNavDepthEvents } from '@/analytics/navTracking';
import MiniPlayer from '@/components/audio/MiniPlayer';
import NowPlayingScreen from '@/screens/audio/NowPlayingScreen';
import { ShareProvider } from '@/utils/shareVerse';
import { currentBuildFingerprint } from '@/utils/buildFingerprint';
import { resetDerivedCachesIfBuildChanged } from '@/utils/derivedCacheReset';
import { prefetchTodayPanchang } from '@/panchang/panchangLaunchPrefetch';
import RootNavigator from '@/navigation/RootNavigator';
import StackLoadBoundary, { setErrorBoundaryHomeAction } from '@/navigation/StackLoadBoundary';
import WidgetCoordinator from '@/widgets/WidgetCoordinator';
import { handleWidgetDeepLink, parseWidgetDeepLink, widgetStartTarget } from '@/widgets/deepLink';
import { launchMark, launchMarkOnce } from '@/utils/launchTrace';
import { startMetaAppEvents } from '@/utils/metaAppEvents';

SplashScreen.preventAutoHideAsync().catch(() => {
  /* noop — already prevented */
});

// One-time global setup: foreground notification presentation.
configureForegroundNotificationHandler();

// Drop the derived caches (panchang day solves, observance year scans, the widget
// dedupe key) when the running build changes — a store update or an OTA — so a bug
// baked into cached data cannot outlive the release that fixes it. Nothing the user
// authored is touched; see `derivedCacheReset` for the allowlist and the exclusions.
//
// MODULE SCOPE, not an effect: the caches await this before touching storage, and
// registering it here is what guarantees it is in flight before React renders
// anything that hydrates. Fire-and-forget — it never rejects.
void resetDerivedCachesIfBuildChanged(currentBuildFingerprint());

// Read the panchang preferences and pull today's persisted day solves into memory
// NOW, concurrently with the splash gate below rather than behind it. Home's
// `आज का पंचांग` card is the one thing on that screen which cannot render from
// bundled JS, and its read used to be the launch's third serial storage round
// trip — after the font/language gate, then after the calendar-system preference
// that only a mounted Home subscribed to. Starting it here is what lets the
// headline paint with the rest of Home instead of two round trips later.
//
// MODULE SCOPE for the same reason as the reset above: it has to be in flight
// before React renders anything that reads it. Fire-and-forget, hydrate-only
// (never a solve), and it never rejects — nothing waits on it and a lost race
// just leaves the hooks on the path they already take.
void prefetchTodayPanchang();

launchMark('app-module-body');

// The idle mark lives here rather than in `launchTrace` (which imports nothing on
// purpose) — it is the moment everything gated on `runAfterInteractions` is
// finally allowed to run, so a late one indicts whatever held the thread.
InteractionManager.runAfterInteractions(() => launchMark('first-ui-idle'));

const INITIAL_TARGET_TIMEOUT_MS = 1_000;

async function prepareStartTarget(target: StartTarget | null): Promise<StartTarget | null> {
      if (target?.tab !== 'PanchangTab' && target?.tab !== 'VratTab') return target;
      try {
        await preloadPanchangStack();
        return target;
      } catch {
        return { tab: 'HomeTab', screen: 'Home' } as StartTarget;
      }
}

export default function App() {
  launchMarkOnce('app-render');
  const [initialTarget, setInitialTarget] = useState<StartTarget | null | undefined>(
    undefined
  );
  // Set when the cold-start target came from the notification that launched us,
  // so the retry loop below does not dispatch the same tap a second time.
  const coldNotificationConsumedRef = useRef(false);
  // Previous screen/tab + its entry time, so each route change can emit the
  // DEPTH signals (screen_dwell for the screen left, tab_switch) alongside the
  // existing screen_view. Refs, not state: this must never trigger a re-render.
  const prevScreenRef = useRef<string | undefined>(undefined);
  const prevTabRef = useRef<string | undefined>(undefined);
  const prevRouteAtRef = useRef<number>(0);
  const [fontsLoaded, fontError] = useFonts({
    VedanshDevotionalText: require('./assets/fonts/VedanshDevotionalText.ttf'),
    NotoSerifDevanagari_500Medium,
    NotoSerifDevanagari_600SemiBold,
    CormorantGaramond_400Regular_Italic,
    CormorantGaramond_500Medium,
    CormorantGaramond_600SemiBold,
    CormorantGaramond_600SemiBold_Italic,
    CormorantGaramond_700Bold,
    NotoSerifGujarati_500Medium,
    NotoSerifGujarati_600SemiBold,
    NotoSerifKannada_500Medium,
    NotoSerifKannada_600SemiBold,
    NotoSerifTelugu_500Medium,
    NotoSerifTelugu_600SemiBold,
    Inter_500Medium,
    Inter_600SemiBold,
    TiroDevanagariSanskrit_400Regular,
  });
  // A font that fails to register must not hold the launch cover forever: the
  // app opens with platform fallback glyphs for that family instead.
  const fontsReady = fontsLoaded || fontError != null;

  if (fontsReady) launchMarkOnce('fonts-ready');

  // Resolve the cold-start destination BEFORE mounting navigation. Two launch
  // sources can name one: a widget URL and the notification tap that launched
  // the app (every family — verse, vrat, muhurat, festive, routine, pitru,
  // japam — resolves to its own screen). Otherwise the tab navigator commits
  // its default Home route first, then an effect redirects after Home has paid
  // its mount cost — which is exactly how a notification tap used to "land on
  // the homepage first". Both reads race the font gate under one bounded
  // timeout, so ordinary launches do not gain another serial startup step.
  useEffect(() => {
    let cancelled = false;
    let settled = false;
    const finish = (target: StartTarget | null, fromNotification = false) => {
      if (cancelled || settled) return;
      settled = true;
      clearTimeout(timeoutId);
      if (fromNotification) coldNotificationConsumedRef.current = true;
      setInitialTarget(target);
    };
    const timeoutId = setTimeout(() => finish(null), INITIAL_TARGET_TIMEOUT_MS);
    const widgetTarget = Linking.getInitialURL()
      .then((url) => {
        const parsed = url?.startsWith('vedansh://widget/') ? parseWidgetDeepLink(url) : null;
        return parsed ? widgetStartTarget(parsed) : null;
      })
      .catch(() => null);
    const notificationTarget = readLaunchNotificationResponse()
      .then((response) =>
        // Snooze taps never navigate (see the cold-start handler below).
        response?.actionIdentifier === JAPAM_SNOOZE_ACTION_ID
          ? null
          : startTargetFromNotification(response)
      )
      .catch(() => null);
    // Landing on the Panchang tab makes its lazily-loaded stack the FIRST screen
    // committed. Evaluate that chunk here, while the blank launch frame is still
    // up, so the cold landing is the warm one: no suspending as the navigator
    // mounts, and a chunk that cannot evaluate falls back to Home instead of
    // throwing past every boundary into a dead screen. Bounded by the same
    // timeout as the reads above.
    const ready = prepareStartTarget;
    // A widget URL wins outright and need not wait on the notification read.
    widgetTarget.then(async (target) => { if (target) finish(await ready(target)); });
    Promise.all([widgetTarget, notificationTarget]).then(async ([fromWidget, fromNotification]) => {
      if (fromWidget) finish(await ready(fromWidget));
      else finish(await ready(fromNotification), fromNotification != null);
    });
    return () => { cancelled = true; clearTimeout(timeoutId); };
  }, []);

  // Home action for every error-boundary fallback (root and per tab).
  useEffect(() => {
    setErrorBoundaryHomeAction(() => {
      if (navigationRef.isReady()) {
        navigationRef.navigate('HomeTab', { screen: 'Home' });
      }
    });
    return () => setErrorBoundaryHomeAction(null);
  }, []);

  // Wire notification taps to deep-link navigation. Handles both:
  //  (a) Cold start — app was killed; iOS launches us with the tap response,
  //      pulled via `getLastNotificationResponseAsync()`.
  //  (b) Warm start — app already running; subscribe via
  //      `addNotificationResponseReceivedListener`.
  /**
   * Keep the background warm-up one tap ahead of wherever the user now is.
   *
   * Cheap by construction: a map lookup and a few Set inserts per navigation.
   * It changes the ORDER of the queue and nothing else — the walk still yields
   * to `InteractionManager` and still warms one module at a time, so following
   * the user cannot cost the screen they are on.
   */
  const handleRouteChange = useCallback(() => {
    const current = navigationRef.getCurrentRoute()?.name;
    prioritise(childRoutes(current));
    // Fire-and-forget usage analytics (no-throw, no-op until configured).
    const rootState = navigationRef.getRootState();
    const currentTab = rootState ? rootState.routes[rootState.index]?.name : undefined;
    const now = Date.now();
    // Depth signals for the screen we are LEAVING (dwell) + any tab change,
    // before recording the new screen_view. No-op on the first change.
    for (const ev of deriveNavDepthEvents(
      prevScreenRef.current,
      prevTabRef.current,
      currentTab,
      now - prevRouteAtRef.current
    )) {
      void emitEvent(ev.name, ev.fields);
    }
    if (current) void emitEvent('screen_view', { screen: current });
    prevScreenRef.current = current;
    prevTabRef.current = currentTab;
    prevRouteAtRef.current = now;
  }, []);

  const handleNavigationReady = useCallback(() => {
    startScreenPrefetch();
    // Show the app before asking ATT; don't add tracking to the splash gate.
    if (Platform.OS !== 'ios') InteractionManager.runAfterInteractions(() => { void startMetaAppEvents(); });
  }, []);

  // The handler is a no-op until `navigationRef.isReady()` so we don't lose
  // taps that arrive before navigation has mounted.
  useEffect(() => {
    if (!fontsReady) return undefined;

    let cancelled = false;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    readLaunchNotificationResponse()
      .then((response) => {
        if (cancelled || !response) return;
        // Already consumed as the navigator's initial route — dispatching it
        // again would only re-navigate to the tab we are already on.
        if (coldNotificationConsumedRef.current) return;
        // Defer until NavigationContainer marks itself ready, but bound the
        // retry — if navigation never readies in ~5 s, give up rather than
        // spinning forever.
        let attempts = 0;
        // Snooze taps are handled ONLY by the live listener below. The
        // cold-start "last response" can be an hours-old tap replayed on an
        // unrelated launch; re-executing it would schedule a phantom ring
        // 5 minutes after app open. Ignore it here (don't navigate either).
        if (response.actionIdentifier === JAPAM_SNOOZE_ACTION_ID) return;
        const tryHandle = () => {
          if (cancelled) return;
          if (handleNotificationResponse(response)) return;
          if (attempts >= 50) return;
          attempts += 1;
          timeoutId = setTimeout(tryHandle, 100);
        };
        tryHandle();
      })
      .catch(() => undefined);

    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      void clearLaunchNotificationResponse();
      if (maybeHandleJapamSnoozeResponse(response)) return;
      if (!navigationRef.isReady()) {
        const target = startTargetFromNotification(response);
        if (target) void prepareStartTarget(target).then(prepared => {
          if (cancelled || !prepared) return;
          if (navigationRef.isReady()) handleNotificationResponse(response);
          else setInitialTarget(prepared);
        });
        return;
      }
      handleNotificationResponse(response);
    });

    const unregisterNotifee = registerNativeAlarmForegroundHandler();

    return () => {
      cancelled = true;
      if (timeoutId !== undefined) clearTimeout(timeoutId);
      sub.remove();
      unregisterNotifee();
    };
  }, [fontsReady]);

  // Cold widget URLs become the navigator's initial route above. Only warm
  // links need an imperative dispatch after the container is already mounted.
  useEffect(() => {
    if (!fontsReady || initialTarget === undefined) return undefined;
    let cancelled = false;
    const sub = Linking.addEventListener('url', ({ url }) => {
      if (!url.startsWith('vedansh://widget/')) return;
      if (!navigationRef.isReady()) {
        const parsed = parseWidgetDeepLink(url);
        if (parsed) void prepareStartTarget(widgetStartTarget(parsed)).then(prepared => {
          if (cancelled || !prepared) return;
          if (navigationRef.isReady()) handleWidgetDeepLink(url);
          else setInitialTarget(prepared);
        });
        return;
      }
      handleWidgetDeepLink(url);
    });
    return () => { cancelled = true; sub.remove(); };
  }, [fontsReady, initialTarget]);

  if (!fontsReady || initialTarget === undefined) {
    // Android releases its native splash when this cover lays out (LaunchCover).
    return <LaunchCover />;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      {/* `initialMetrics` is the launch-jerk fix, not an optimization to trim.
          Without it the provider renders NOTHING until the first native inset
          event crosses the (busy) launch JS thread, and the whole tree then
          mounts on whatever that first event carried — on Android cold starts
          under edge-to-edge that can be a pre-attach zero, so Home painted
          flush under the status bar, sat frozen behind the mount burst, and
          lurched down by the status-bar height when the corrected insets
          finally applied. Seeding from the native module's constants gives the
          first committed frame its final insets, so any later inset event is a
          no-op instead of a visible reflow. */}
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <FontScaleProvider>
        <ThemeProvider>
          <GitaLanguageProvider>
            {/* Root error boundary: inside theme + language so its fallback is
                localized, outside every other provider so a throwing provider or
                screen shows Retry / Home instead of killing the app. */}
            <StackLoadBoundary>
            <AudioPlayerProvider>
            {/* Read-aloud needs the reading language and its own prefs; it sits
                inside AudioPlayerProvider so both register with the playback
                arbiter that keeps recorded audio and TTS mutually exclusive. */}
            <ReadAloudPrefsProvider>
            <ReadAloudProvider>
            <BookmarksProvider getSaveOrigin={getBookmarkSaveOrigin}>
              <VratFollowProvider>
              {/* Dated one-shot muhurat follows (PRD-16 §6.7). Sibling of the
                  vrat store, not a reuse: the key is (occasion, civil day). */}
              <MuhuratFollowProvider>
              {/* पितृ स्मरण entries (PRD-17) — device-only AsyncStorage, no sync. */}
              <PitruSmaranProvider>
              {/* दान-पुण्य खाता (PRD-26) — device-only AsyncStorage, no totals. */}
              <DaanLedgerProvider>
              <UserActivityProvider>
                <NewContentProvider>
                  <ReadingProgressProvider>
                    <JapamCounterProvider>
                      <RoutineProvider>
                      <SadhanaProvider>
                      <RoutineSheetProvider>
                      <NotificationPreferencesProvider>
                        <JapamAlarmsProvider>
                        <PanchangLocationProvider>
                        <TourProvider>
                        {/* Inside TourProvider + NotificationPreferencesProvider:
                            the rating gate reads their "a surface is already
                            asking" flags so prompts can't stack (§54). */}
                        <RatingPromptProvider>
                        <ShareProvider>
                          <AppReadyGate targeted={!!initialTarget}>
                          <View style={{ flex: 1 }}>
                            {/* The cold-start destination is the container's
                                INITIAL STATE, not a tab's initialParams: state
                                is consumed once at mount, whereas initialParams
                                live in route.params all session and get
                                re-consumed on every return to that tab —
                                pushing the target again and again until the app
                                froze (navigation/startTarget.ts). */}
                            <NavigationContainer
                              ref={navigationRef}
                              initialState={
                                initialTarget ? buildInitialNavigationState(initialTarget) : undefined
                              }
                              /* The first screen is committed — start warming the
                                 rest breadth-first from Home. Everything it touches
                                 waits on InteractionManager, so this can only use
                                 time the UI is not using (navigation/screenPrefetch). */
                              onReady={handleNavigationReady}
                              /* ...and then follow the user. Breadth-first from Home
                                 is the right guess only until they move; after that,
                                 what is worth warming is whatever THIS screen opens.
                                 Pushing the current route's children to the front
                                 keeps the walk one tap ahead however deep they go,
                                 instead of finishing a depth they have already left
                                 behind. Ordering only — it cannot block or drop a
                                 screen, just reach it sooner. */
                              onStateChange={handleRouteChange}
                            >
                              <StatusBar style="dark" />
                              <RootNavigator />
                              <LaunchAskHost targeted={!!initialTarget} />
                              <UpdateReadyModal />
                              <WhatsNewModal suppressed={!!initialTarget} />
                              <ExploreLaunch targeted={!!initialTarget} />
                            </NavigationContainer>
                            <RoutineCelebrationOverlay />
                            <SadhanaCompletionOverlay />
                            <VratReminderScheduler />
                            {/* Muhurat follows (PRD-16 §6.7). Must stay inside
                                PanchangLocationProvider: every window is
                                sunrise-derived, so it re-derives them (and
                                re-arms) on a location/calendar-system change. */}
                            <MuhuratReminderScheduler />
                            {/* Default-on festival pushes. Below
                                NotificationPreferencesProvider for the pref +
                                shared permission grant. Uses the city and
                                accepted day-of requests from the Vrat scheduler. */}
                            <FestiveReminderScheduler />
                            {/* वापसी स्मरण — default-on, no setting: a ladder
                                of weekday-deity nudges re-armed from every app
                                open, so one fires only after 3+ days away.
                                Needs only the shared permission grant + lang. */}
                            <ReturnReminderScheduler />
                            <PitruSmaranReminderScheduler />
                            {/* जन्म तिथि (PRD-29) — per-person OPT-IN only; the
                                planner's worst case is 8 pending (roster cap). */}
                            <JanmaTithiReminderScheduler />
                            <SadhanaReminderScheduler />
                            {/* Per-routine reminders (PRD-07 P3). Inside
                                RoutineProvider + NotificationPreferencesProvider
                                + the progress/activity providers its §7
                                completion-suppression signal reads. */}
                            <RoutineReminderScheduler />
                            {/* Feeds the daily-verse scheduler each fire day's
                                tithi/vrat for its title. Must stay inside
                                PanchangLocationProvider — the notification
                                provider itself sits above it. */}
                            <DailyVerseAngaBridge />
                            {/* Captures this install's Expo push token once the
                                shared grant exists — the only remote-push
                                groundwork in the tree. Schedules nothing,
                                prompts for nothing, and uploads nothing until
                                `PUSH_REGISTRY_ENDPOINT` is set. */}
                            <PushTokenRegistrar />
                            {/* Once-a-day PII-free snapshot (daily open,
                                notification-permission state, enabled alarms).
                                Runs for every install, not just granted ones;
                                uploads nothing until the heartbeat endpoint and
                                device-registration key are set. */}
                            <DeviceHeartbeat />
                            {/* Headless usage analytics: app_open/screen_view +
                                offline/batched flush. No-throw, no-op until the
                                events endpoint + key are configured. */}
                            <AnalyticsFlusher />
                            <WidgetCoordinator />
                            <MiniPlayer />
                            <BookmarkSaveToast />
                            <NowPlayingScreen />
                            {/* Top-level so the spotlight overlays the tab bar +
                                mini-player, and is in-tree (not a Modal) so it can
                                ring the live UI and stay visible to a11y/Maestro. */}
                            <FeatureTour suppressed={!!initialTarget} />

                          {/* Last in the stack: the rating ask never competes
                              with the tour, onboarding, or What's New — its gate
                              stands down while any of those want the screen. */}
                          <RatingPromptSheet />
                          </View>
                          </AppReadyGate>
                        </ShareProvider>
                        </RatingPromptProvider>
                        </TourProvider>
                        </PanchangLocationProvider>
                        </JapamAlarmsProvider>
                      </NotificationPreferencesProvider>
                      </RoutineSheetProvider>
                      </SadhanaProvider>
                      </RoutineProvider>
                    </JapamCounterProvider>
                  </ReadingProgressProvider>
                </NewContentProvider>
              </UserActivityProvider>
              </DaanLedgerProvider>
              </PitruSmaranProvider>
              </MuhuratFollowProvider>
              </VratFollowProvider>
            </BookmarksProvider>
            </ReadAloudProvider>
            </ReadAloudPrefsProvider>
            </AudioPlayerProvider>
            </StackLoadBoundary>
          </GitaLanguageProvider>
        </ThemeProvider>
        </FontScaleProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/**
 * Font-size and language preferences both change Home geometry. Keep Home hidden
 * until those two layout-critical reads finish, so Home's first visible frame is
 * already its final frame and an immediate press cannot be cancelled by
 * preference hydration moving the category grid. iOS holds the native splash for
 * this; Android shows the identical ivory LaunchCover, because a held native
 * splash leaves the window undrawn and unfocused (an ANR on any key press).
 */
function AppReadyGate({ children, targeted }: { children: React.ReactNode; targeted: boolean }) {
  const { isLoading: fontScaleLoading } = useFontScale();
  const { isLoading: languageLoading } = useGitaLanguage();
  const ready = !fontScaleLoading && !languageLoading;
  const hideSplash = useCallback(() => {
    if (!ready) return;
    launchMarkOnce('splash-hidden (first frame)');
    return SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);

  if (!ready) {
    return <LaunchCover />;
  }

  return (
    <View style={{ flex: 1 }}>
      {/* Reveal disabled (ANR mitigation): every launch takes the bypass path. */}
      <BrandLaunchGate targeted={targeted || !BRAND_LAUNCH_REVEAL_ENABLED} onReady={hideSplash}>{children}</BrandLaunchGate>
    </View>
  );
}


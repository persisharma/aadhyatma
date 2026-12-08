import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('startup coordinator keeps planner and Panchang graph behind a dynamic boundary', () => {
  const source = fs.readFileSync(path.join(process.cwd(), 'src/widgets/WidgetCoordinator.tsx'), 'utf8');
  assert.doesNotMatch(source, /^import .*\/(?:planCache|planPayload)/m);
  assert.match(source, /runWhenIdle\(async \(\) => \{[\s\S]*?require\('\.\/planCache'\)/);
  assert.match(source, /\(input, isCancelled\) => \{\s*const [^;]*?require\('\.\/planPayload'\)/);
  // Deferred behind the idle queue — through the one helper that wraps
  // `InteractionManager` (`utils/runWhenIdle`, see `runWhenIdleOnly.test.ts`).
  assert.match(source, /runWhenIdle\(/);
  assert.match(source, /generation !== generationRef\.current/);
  assert.match(source, /deviceTimeZone/);
});

test('native consumers include recovery and freshness validation', () => {
  const android = fs.readFileSync(path.join(process.cwd(), 'plugins/home-widgets/android/WidgetPayloadContract.kt'), 'utf8') + fs.readFileSync(path.join(process.cwd(), 'plugins/home-widgets/android/VedanshWidgetProvider.kt'), 'utf8');
  const ios = fs.readFileSync(path.join(process.cwd(), 'plugins/home-widgets/ios/WidgetPayloadContract.swift'), 'utf8') + fs.readFileSync(path.join(process.cwd(), 'plugins/home-widgets/ios/VedanshWidgets.swift'), 'utf8');
  for (const source of [android, ios]) {
    assert.match(source, /schemaVersion/);
    assert.match(source, /validThrough/);
    assert.match(source, /Asia\/Kolkata/);
    assert.match(source, /ताज़ा/);
    assert.match(source, /vedansh:\/\/widget\/panchang\?date=/);
  }
});

// The Sept 2026 regression: both readers drew the day's SUNRISE tithi until
// midnight, so the card disagreed with the app's own glance from the handover
// onwards — and neither platform had a wake-up on that handover to draw with.
// Guard both halves of the fix in both native readers.
test('both native readers select the running tithi and refresh on its handover', () => {
  const root = process.cwd();
  const swift = ['ios/WidgetPayloadContract.swift', 'ios/VedanshWidgets.swift']
    .map((file) => fs.readFileSync(path.join(root, 'plugins/home-widgets', file), 'utf8')).join('\n');
  const kotlin = ['android/WidgetPayloadContract.kt', 'android/VedanshWidgetProvider.kt']
    .map((file) => fs.readFileSync(path.join(root, 'plugins/home-widgets', file), 'utf8')).join('\n');

  for (const source of [swift, kotlin]) {
    assert.match(source, /tithiSegments/);
    assert.match(source, /runningTithi/);
    // The chain is validated before it is trusted (ordering is what makes the
    // single forward scan correct), and the till line is actually drawn.
    assert.match(source, /[Vv]alidTithiSegments/);
    assert.match(source, /till/);
  }
  // iOS refreshes by putting a timeline entry ON each solved handover…
  assert.match(swift, /for segment in day\.tithiSegments \?\? \[\][\s\S]{0,240}dates\.insert/);
  assert.doesNotMatch(swift, /Text\(p\.tithi\.value\(lang\)\)/);
  // …Android by an AlarmManager wake-up, because updatePeriodMillis is floored
  // at 30 minutes and does not wake a dozing device.
  assert.match(kotlin, /nextBoundaryMs/);
  assert.match(kotlin, /setAndAllowWhileIdle\(AlarmManager\.RTC_WAKEUP/);
  assert.match(kotlin, /override fun onDisabled[\s\S]{0,200}cancel\(/);
  // Exact alarms would need a user-granted SCHEDULE_EXACT_ALARM; a tithi
  // handover is a minute-level fact and must not introduce that prompt.
  assert.doesNotMatch(kotlin, /\.setExact\w*\(|setAlarmClock\(|canScheduleExactAlarms\(/);
});

test('iOS emits offline dated entries, one kind per content type, and registers copied fonts', () => {
  const source = fs.readFileSync(path.join(process.cwd(), 'plugins/home-widgets/ios/VedanshWidgets.swift'), 'utf8');
  const plist = fs.readFileSync(path.join(process.cwd(), 'plugins/home-widgets/ios/Info.plist'), 'utf8');
  assert.match(source, /payload\.panchang\.days/);
  assert.match(source, /payload\.verses\.days/);
  // Content and size are independent (design.md §59): one widget kind per content
  // type, each advertising its own families — see catalog.test.ts for the exact
  // family↔size parity with the in-app gallery.
  for (const kind of ['VedanshVerseWidget', 'VedanshPanchangWidget', 'VedanshJapamWidget']) {
    assert.match(source, new RegExp(`let kind = "${kind}"`));
  }
  assert.equal(source.match(/\.supportedFamilies\(/g)?.length, 3);
  assert.match(plist, /CFBundleExecutable/);
  assert.match(plist, /UIAppFonts/);
});

test('config plugins wire the canonical fixture into both native decoders', () => {
  const androidPlugin = fs.readFileSync(path.join(process.cwd(), 'plugins/withHomeWidgets.js'), 'utf8');
  const iosPlugin = fs.readFileSync(path.join(process.cwd(), 'plugins/withHomeWidgetsIos.js'), 'utf8');
  const fixture = fs.readFileSync(path.join(process.cwd(), 'src/widgets/fixtures/widget-payload-v1.json'), 'utf8');
  assert.doesNotThrow(() => JSON.parse(fixture));
  assert.match(androidPlugin, /widget-payload-v1\.json/);
  assert.match(iosPlugin, /widget-payload-v1\.json/);
  assert.match(iosPlugin, /WidgetPayloadContract\.swift/);
});

test('App resolves a cold widget URL or launching notification before navigation mounts', () => {
  const app = fs.readFileSync(path.join(process.cwd(), 'App.tsx'), 'utf8');
  const tabs = fs.readFileSync(path.join(process.cwd(), 'src/navigation/TabNavigator.tsx'), 'utf8');
  const widgetLink = fs.readFileSync(path.join(process.cwd(), 'src/widgets/deepLink.ts'), 'utf8');
  assert.match(app, /Linking\.getInitialURL\(\)/);
  assert.match(app, /INITIAL_TARGET_TIMEOUT_MS/);
  assert.match(app, /setTimeout\(\(\) => finish\(null\)/);
  assert.match(app, /clearTimeout\(timeoutId\)/);
  assert.match(app, /parseWidgetDeepLink\(url\)/);
  assert.match(app, /widgetStartTarget\(parsed\)/);
  // The notification that launched the app is read in the SAME pre-mount race,
  // so every family's tap reaches its own screen without mounting Home first.
  // A widget URL still wins without waiting on it.
  assert.match(app, /startTargetFromNotification\(response\)/);
  assert.match(app, /Promise\.all\(\[widgetTarget, notificationTarget\]\)/);
  // A widget URL still wins outright, without waiting on the notification read.
  assert.match(app, /widgetTarget\.then\(async \(target\) => \{ if \(target\) finish\(await ready\(target\)\); \}\)/);
  assert.match(app, /coldNotificationConsumedRef\.current\) return;/);
  assert.doesNotMatch(app, /retryWidgetDeepLink/);

  // The destination is the container's initialState — consumed ONCE at mount.
  assert.match(app, /initialState=\{[\s\S]{0,160}buildInitialNavigationState\(initialTarget\)/);
  assert.match(app, /<RootNavigator \/>/);
  // REGRESSION GUARD: never express a cold-start destination as a tab's
  // initialParams. Those stay in route.params for the session, so React
  // Navigation re-consumes a nested { screen, params } on every return to that
  // tab and pushes the target again — the Panchang widget tap piled up copies
  // of the app's heaviest screen until it froze (Sept 2026).
  assert.doesNotMatch(tabs, /initialParams=/);
  assert.match(tabs, /initialRouteName="HomeTab"/);
  // Widget japam links push over Home rather than replacing it as the root.
  assert.match(widgetLink, /screen: 'JapamCounter'/);
  assert.match(widgetLink, /screen: 'CategoryList'/);

  // A cold landing on the Panchang tab makes its lazily-loaded stack the FIRST
  // screen committed. That chunk is evaluated during the pre-mount race, so the
  // cold path matches the warm one and a chunk that cannot evaluate falls back
  // to Home instead of suspending or throwing into a dead screen.
  const lazyStack = fs.readFileSync(path.join(process.cwd(), 'src/navigation/lazyPanchangStack.ts'), 'utf8');
  assert.match(app, /preloadPanchangStack\(\)/);
  assert.match(app, /target\?\.tab !== 'PanchangTab'/);
  assert.match(app, /\{ tab: 'HomeTab', screen: 'Home' \} as StartTarget/);
  // ONE shared promise, so the preload and the React.lazy render never race two
  // evaluations of the same chunk.
  assert.match(lazyStack, /loading \?\?= import\('\.\/PanchangStackNavigator'\)/);
  // The lazy is rebuilt after a failed load (a boundary's Retry), so it is a
  // `let` behind a stable exported component rather than an exported const.
  assert.match(lazyStack, /let LazyStack = lazy\(load\)/);
  assert.match(lazyStack, /export function LazyPanchangStackNavigator/);
  assert.doesNotMatch(tabs, /lazy\(\(\) => import/);
  // The lazy stack renders inside an error boundary, outside the Suspense one.
  assert.match(tabs, /<StackLoadBoundary>[\s\S]*<Suspense[\s\S]*LazyPanchangStackNavigator[\s\S]*<\/Suspense>[\s\S]*<\/StackLoadBoundary>/);
});

test('widget planning selects indexed verses without materialising the complete pool', () => {
  const planner = fs.readFileSync(path.join(process.cwd(), 'src/widgets/planPayload.ts'), 'utf8');
  const scheduler = fs.readFileSync(path.join(process.cwd(), 'src/notifications/scheduler.ts'), 'utf8');
  const routineUnits = fs.readFileSync(path.join(process.cwd(), 'src/data/routine/units.ts'), 'utf8');
  const pool = fs.readFileSync(path.join(process.cwd(), 'src/data/versePool.ts'), 'utf8');
  assert.doesNotMatch(planner, /getVersePool\(/);
  assert.doesNotMatch(scheduler, /getVersePool\(/);
  assert.doesNotMatch(routineUnits, /getVersePool\(/);
  assert.match(planner, /getVerseAtPoolIndex/);
  assert.match(scheduler, /getVerseAtPoolIndex/);
  assert.match(pool, /function getVerseAtPoolIndex/);
  assert.doesNotMatch(pool.match(/export function findVerse[\s\S]*$/)?.[0] ?? '', /getVersePool\(/);
});

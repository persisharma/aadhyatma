import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { TourProvider, useTour } from '../TourContext';
import { APP_TOUR_VERSION } from '@/data/tour/whatsNew';
let ctx: ReturnType<typeof useTour>, tree: TestRenderer.ReactTestRenderer;
function Capture() {
  ctx = useTour();
  return null;
}
async function mount() {
  await act(async () => {
    tree = TestRenderer.create(
      <TourProvider>
        <Capture />
      </TourProvider>,
    );
  });
}
beforeEach(async () => {
  await AsyncStorage.clear();
});
afterEach(() => {
  act(() => tree?.unmount());
});
test('fresh install starts with setup; tour and What’s New are held', async () => {
  await mount();
  expect(ctx.shouldShowOnboardingSetup).toBe(true);
  expect(ctx.shouldShowFirstLaunchTour).toBe(false);
  expect(ctx.shouldShowWhatsNew).toBe(false);
  expect(await AsyncStorage.getItem('@vedansh/onboarding-phase')).toBe('setup');
});
test('setup completes straight to done; tour is opt-in, no forced What’s New (PR-B)', async () => {
  // PR-B: the forced first-launch tour became opt-in. Finishing setup lands the
  // user on content (phase done) and records BOTH version markers so neither the
  // tour nor What's New auto-fires.
  await mount();
  await act(async () => {
    await ctx.markOnboardingSetupCompleted();
  });
  expect(ctx.shouldShowOnboardingSetup).toBe(false);
  expect(ctx.shouldShowFirstLaunchTour).toBe(false);
  expect(ctx.shouldShowWhatsNew).toBe(false);
  expect(await AsyncStorage.getItem('@vedansh/onboarding-phase')).toBe('done');
  expect(await AsyncStorage.getItem('@vedansh/tour-completed-v')).toBe(APP_TOUR_VERSION);
  expect(await AsyncStorage.getItem('@vedansh/whats-new-seen-v')).toBe(APP_TOUR_VERSION);
});
test('a relaunch mid-setup stays in setup and never auto-shows the tour (PR-B)', async () => {
  await AsyncStorage.multiSet([
    ['@vedansh/onboarding-phase', 'setup'],
    ['@vedansh/language', 'gu'],
  ]);
  await mount();
  expect(ctx.shouldShowOnboardingSetup).toBe(true);
  expect(ctx.shouldShowFirstLaunchTour).toBe(false);
  expect(ctx.shouldShowWhatsNew).toBe(false);
});
test('an existing user persisted mid-tour migrates to done — not stranded, no forced tour (PR-B)', async () => {
  // Before PR-B a user could rest in phase 'tour'. The opt-in gate must not
  // strand them (never tour, never advancing to done → never future What's New).
  await AsyncStorage.multiSet([
    ['@vedansh/onboarding-phase', 'tour'],
    ['@vedansh/language', 'gu'],
  ]);
  await mount();
  expect(ctx.shouldShowOnboardingSetup).toBe(false);
  expect(ctx.shouldShowFirstLaunchTour).toBe(false);
  expect(await AsyncStorage.getItem('@vedansh/onboarding-phase')).toBe('done');
});
test('upgrader keeps What’s New and skips setup', async () => {
  await AsyncStorage.setItem('@vedansh/bookmarks', '[]');
  await mount();
  expect(ctx.shouldShowOnboardingSetup).toBe(false);
  expect(ctx.shouldShowWhatsNew).toBe(true);
});
test('replay runs only the tour and preserves completed setup', async () => {
  await AsyncStorage.multiSet([
    ['@vedansh/tour-completed-v', APP_TOUR_VERSION],
    ['@vedansh/onboarding-setup-v', APP_TOUR_VERSION],
  ]);
  await mount();
  await act(async () => {
    await ctx.resetTour();
  });
  expect(ctx.shouldShowFirstLaunchTour).toBe(true);
  expect(ctx.shouldShowOnboardingSetup).toBe(false);
  await act(async () => {
    await ctx.markTourCompleted();
  });
  expect(ctx.shouldShowOnboardingSetup).toBe(false);
  expect(await AsyncStorage.getItem('@vedansh/onboarding-setup-v')).toBe(
    APP_TOUR_VERSION,
  );
});

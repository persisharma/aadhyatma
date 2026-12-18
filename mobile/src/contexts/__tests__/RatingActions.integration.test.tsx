import React from 'react';
import { AppState, Platform, Linking, Share } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { BookmarksProvider, useBookmarks, type BookmarkRef } from '@/contexts/BookmarksContext';
import { RatingPromptProvider, useRatingPrompt, RATING_PROMPT_DELAY_MS } from '@/contexts/RatingPromptContext';
import { useRatingShare } from '@/utils/useRatingShare';
import { beginRatingInteraction, isRatingInteractionActive } from '@/contexts/ratingInteraction';
import { RATING_PROMPT_STORAGE_KEY, REASK_COOLDOWN_DAYS } from '@/data/ratingPrompt';

// The custom sheet and its response cadence belong to Android.
beforeEach(() => { jest.replaceProperty(Platform, 'OS', 'android'); });
afterEach(() => { jest.restoreAllMocks(); });

const mockStore = new Map<string, string>();
let mockTaken = false;
let mockRatingOwned = false;
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: (key: string) => Promise.resolve(mockStore.get(key) ?? null),
  setItem: (key: string, value: string) => { mockStore.set(key, value); return Promise.resolve(); },
}));
jest.mock('@/contexts/NotificationPreferencesContext', () => ({
  useNotificationPreferences: () => ({ meta: { appOpenCount: 1 }, isLoading: false }),
}));
jest.mock('@/contexts/UserActivityContext', () => ({
  useUserActivity: () => ({ lifetimeTotals: () => ({ activeDays: 0, totalReads: 0 }), isLoading: false }),
}));
jest.mock('@/contexts/TourContext', () => ({
  useTour: () => ({ isLoading: false }),
}));
jest.mock('@/components/launchAskStore', () => ({
  useLaunchAsks: () => ({ ready: true, selectionComplete: true, taken: mockTaken, ratingOwned: mockRatingOwned }),
  claimRatingAsk: () => { if (mockTaken && !mockRatingOwned) return false; mockTaken = true; mockRatingOwned = true; return true; },
}));

let bookmarks: ReturnType<typeof useBookmarks>;
let rating: ReturnType<typeof useRatingPrompt>;
let share: ReturnType<typeof useRatingShare>;
function Probe() {
  bookmarks = useBookmarks(); rating = useRatingPrompt(); share = useRatingShare();
  return null;
}
let tree: TestRenderer.ReactTestRenderer;
async function mount() {
  // The actual App provider order: Bookmarks is ABOVE rating.
  await act(async () => { tree = TestRenderer.create(
    <BookmarksProvider><RatingPromptProvider><Probe /></RatingPromptProvider></BookmarksProvider>,
  ); });
}
const saved: BookmarkRef = { id: 'gita-1-0', sourceId: 'gita', chapter: 1, verseIndex: 0,
  savedAt: 1000, previewHi: 'श्लोक', previewEn: 'Verse' };
async function settle() { await act(async () => { jest.advanceTimersByTime(RATING_PROMPT_DELAY_MS); }); }

beforeEach(() => { jest.useFakeTimers(); mockStore.clear(); mockTaken = false; mockRatingOwned = false; });
afterEach(() => {
  if (tree) act(() => tree.unmount());
  jest.restoreAllMocks(); jest.useRealTimers();
});

it('new wishlist saves trigger and persist an ask with zero reading, despite provider order', async () => {
  await mount();
  act(() => bookmarks.addBookmark(saved));
  expect(rating.visible).toBe(false);
  await settle();
  expect(rating.visible).toBe(true);
  expect(JSON.parse(mockStore.get(RATING_PROMPT_STORAGE_KEY)!)).toMatchObject({
    askCount: 1, asksByTrigger: { 'bookmark-saved': 1 },
  });
  expect(JSON.parse(mockStore.get('@vedansh/bookmarks')!)).toHaveLength(1);
});

it('restoring, replacing and removing a bookmark do not ask', async () => {
  mockStore.set('@vedansh/bookmarks', JSON.stringify([saved]));
  await mount(); await settle();
  act(() => bookmarks.addBookmark({ ...saved, savedAt: 2000 }));
  await settle();
  act(() => bookmarks.removeBookmark(saved.id));
  await settle();
  expect(rating.visible).toBe(false);
  expect(mockStore.has(RATING_PROMPT_STORAGE_KEY)).toBe(false);
});

it.each([Share.sharedAction, Share.dismissedAction])('direct shares report only a completed share: %s', async (action) => {
  jest.spyOn(Share, 'share').mockResolvedValue({ action });
  await mount();
  await act(async () => { await share({ message: 'Calendar or app share' }); });
  await settle();
  expect(rating.visible).toBe(action === Share.sharedAction);
  expect(isRatingInteractionActive()).toBe(false);
});

it('does not ask on a failed hand-off and releases the interaction guard', async () => {
  jest.spyOn(Share, 'share').mockRejectedValue(new Error('No target'));
  await mount();
  await act(async () => { await share({ message: 'Text' }); });
  await settle();
  expect(rating.visible).toBe(false);
  expect(isRatingInteractionActive()).toBe(false);
});

it.each(['low-rating', 'daily-budget'])('actions honour %s suppression', async (reason) => {
  if (reason === 'daily-budget') mockTaken = true;
  else mockStore.set(RATING_PROMPT_STORAGE_KEY, JSON.stringify({
    outcome: reason === 'rated' ? 'rated' : 'pending', storeHandoffCount: reason === 'rated' ? 2 : 0,
    lastAskedAt: reason === 'cooldown' ? Date.now() : 1,
    lowRatedAt: reason === 'low-rating' ? Date.now() : null,
  }));
  await mount();
  act(() => bookmarks.addBookmark(saved));
  await settle();
  expect(rating.visible).toBe(false);
});

it('cancels an automatic open if a share flow owns the screen during the delay', async () => {
  await mount();
  act(() => bookmarks.addBookmark(saved));
  const finish = beginRatingInteraction();
  await settle();
  expect(rating.visible).toBe(false);
  finish(); finish();
  expect(isRatingInteractionActive()).toBe(false);
  expect(mockStore.has(RATING_PROMPT_STORAGE_KEY)).toBe(false);
});

it('never opens over the background app', async () => {
  await mount();
  act(() => bookmarks.addBookmark(saved));
  const before = AppState.currentState;
  AppState.currentState = 'background';
  try { await settle(); expect(rating.visible).toBe(false); }
  finally { AppState.currentState = before; }
});

it('manual rating cancels a pending action ask', async () => {
  jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  await mount();
  act(() => { bookmarks.addBookmark(saved); rating.open(); });
  await act(async () => { await rating.rate(5); });
  jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction });
  await settle();
  expect(rating.visible).toBe(false);
  expect(rating.state.outcome).toBe('rated');
  expect(rating.state.response).toBe('store');
  expect(rating.state.askCount).toBe(0);
});


it('repeats on the next completed action after dismissal, within the same session/day', async () => {
  await mount();
  act(() => bookmarks.addBookmark(saved)); await settle();
  expect(rating.visible).toBe(true);
  act(() => rating.dismiss());
  jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction });
  await act(async () => { await share({ message: 'Next action' }); }); await settle();
  expect(rating.visible).toBe(true);
  expect(rating.state.askCount).toBe(2);
});

it('a low-star submission closes the prompt and keeps the 30-day pause', async () => {
  await mount();
  act(() => bookmarks.addBookmark(saved)); await settle();
  await act(async () => { await rating.rate(2); });
  expect(rating.visible).toBe(true);
  await act(async () => { await rating.rate(2, 'content'); });
  expect(rating.visible).toBe(false);
  jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction });
  await act(async () => { await share({ message: 'Next action' }); }); await settle();
  expect(rating.visible).toBe(false);
  expect(rating.state.response).toBe('low');
});

it('during the first week after a redirect only a completed action earns the first social prompt', async () => {
  jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction });
  await mount(); act(() => bookmarks.addBookmark(saved)); await settle();
  await act(async () => { await rating.rate(5); });
  act(() => rating.requestAsk('app-engaged')); await settle();
  expect(rating.visible).toBe(false);
  await act(async () => { await share({ message: 'Next completed action' }); }); await settle();
  expect(rating.visible).toBe(true);
  expect(rating.promptKind).toBe('social');
  expect(rating.state.askCount).toBe(1);
  expect(rating.state.social.askCount).toBe(1);
});

it('dismissal can return on time alone after the re-ask cooldown', async () => {
  await mount(); act(() => bookmarks.addBookmark(saved)); await settle();
  act(() => rating.dismiss());
  await act(async () => { jest.advanceTimersByTime(REASK_COOLDOWN_DAYS * 86400000); });
  await settle();
  expect(rating.visible).toBe(true);
});


it('cold reload routes legacy store hand-offs to social on a new action', async () => {
  mockStore.set(RATING_PROMPT_STORAGE_KEY, JSON.stringify({ outcome: 'rated', lastAskedAt: Date.now() - 2 * 86400000 }));
  jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction });
  await mount(); await settle();
  expect(rating.visible).toBe(false);
  await act(async () => { await share({ message: 'After cold reload' }); }); await settle();
  expect(rating.visible).toBe(true);
  expect(rating.promptKind).toBe('social');
  expect(rating.state.storeHandoffCount).toBe(1);
});

const mockOptionalModule = jest.fn();
jest.mock('expo', () => ({ requireOptionalNativeModule: (...args: unknown[]) => mockOptionalModule(...args) }));

it.each(['available', 'suppressed', 'missing', 'failed'])('iOS bookmark save with %s StoreKit', async (mode) => {
  jest.replaceProperty(Platform, 'OS', 'ios');
  const previousState = AppState.currentState;
  AppState.currentState = 'active';
  const requestReview = jest.fn().mockImplementation(async () => {
    if (mode === 'failed') throw new Error('No scene');
  });
  mockOptionalModule.mockReturnValue(mode === 'missing' ? null : {
    isAvailableAsync: async () => mode !== 'suppressed', requestReview,
  });
  const link = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  link.mockClear();
  await mount();
  act(() => bookmarks.addBookmark(saved)); await settle();
  expect(mockOptionalModule).toHaveBeenCalledWith('ExpoStoreReview');
  expect(requestReview).toHaveBeenCalledTimes(['available', 'failed'].includes(mode) ? 1 : 0);
  expect(rating.visible).toBe(false);
  expect(rating.state).toMatchObject({ askCount: 1, outcome: 'pending', storeHandoffCount: 0, social: { askCount: 0 } });
  act(() => bookmarks.addBookmark({ ...saved, id: 'second' })); await settle();
  expect(rating.state.askCount).toBe(1);
  expect(link).not.toHaveBeenCalled();
  await act(async () => rating.open());
  expect(link).toHaveBeenCalledTimes(1);
  AppState.currentState = previousState;
  expect(rating.visible).toBe(false);
});

it('reserves an overdue Android rating for a completed action, even when a social repeat is due', async () => {
  const now = Date.now();
  mockStore.set(RATING_PROMPT_STORAGE_KEY, JSON.stringify({
    outcome: 'rated', askCount: 3, storeHandoffCount: 1, respondedAt: now - 8 * 86400000,
    social: { campaignId: 'initial', lastAskedAt: now - 4 * 86400000, askCount: 1 },
  }));
  await mount(); await settle();
  expect(rating.visible).toBe(false);
  act(() => rating.requestAsk('app-engaged')); await settle();
  expect(rating.visible).toBe(false);
  act(() => bookmarks.addBookmark(saved)); await settle();
  expect(rating.visible).toBe(true);
  expect(rating.promptKind).toBe('rating');
  act(() => rating.dismiss()); await settle();
  expect(rating.visible).toBe(false);
  act(() => tree.unmount());
  await mount(); await settle();
  expect(rating.visible).toBe(false);
  act(() => rating.requestAsk('reading-complete')); await settle();
  expect(rating.promptKind).toBe('social');
  expect(rating.state.askCount).toBe(4);
});

it('counts only visible follow-ups and keeps them available after social confirmations', async () => {
  mockStore.set(RATING_PROMPT_STORAGE_KEY, JSON.stringify({
    outcome: 'rated', respondedAt: Date.now() - 8 * 86400000,
    social: { campaignId: 'initial', confirmed: { instagram: true, facebook: true } },
  }));
  await mount(); await settle();
  act(() => rating.requestAsk('mala-complete'));
  const finish = beginRatingInteraction();
  await settle(); finish();
  expect(rating.visible).toBe(false);
  act(() => rating.requestAsk('routine-complete')); await settle();
  expect(rating.visible).toBe(true);
  expect(rating.promptKind).toBe('rating');
  expect(rating.state).toMatchObject({ postStoreAskCount: 1, asksByTrigger: { 'routine-complete': 1 } });
  await act(async () => { await rating.rate(2, 'audio'); });
  act(() => tree.unmount());
  await mount(); await settle();
  act(() => rating.requestAsk('reading-complete')); await settle();
  expect(rating.visible).toBe(false);
  expect(rating.state.response).toBe('low');
});

it('waits for a key action after Play and pauses both prompts after low feedback', async () => {
  const day = 86400000;
  const play = jest.spyOn(Linking, 'openURL').mockClear().mockResolvedValue(true);
  await mount();
  act(() => bookmarks.addBookmark(saved)); await settle();
  await act(async () => { await rating.rate(4); });
  expect(play).toHaveBeenCalledTimes(1);
  jest.setSystemTime(Date.now() + 7 * day);
  act(() => rating.requestAsk('app-engaged')); await settle();
  expect(rating.visible).toBe(false);
  act(() => rating.requestAsk('reading-complete')); await settle();
  expect(rating.visible).toBe(true);
  expect(rating.promptKind).toBe('rating');
  await act(async () => { await rating.rate(3, 'content'); });
  act(() => tree.unmount());
  await mount(); await settle();
  jest.setSystemTime(Date.now() + 29 * day);
  act(() => rating.requestAsk('routine-complete')); await settle();
  expect(rating.visible).toBe(false);
  jest.setSystemTime(Date.now() + day);
  act(() => rating.requestAsk('mala-complete')); await settle();
  expect(rating.visible).toBe(true);
  expect(rating.promptKind).toBe('rating');
  expect(rating.state.postStoreAskCount).toBe(2);
  expect(play).toHaveBeenCalledTimes(1);
});

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import JapamAudioPlayer from '../JapamAudioPlayer';
import RateStepper from '../RateStepper';
import type { Lang } from '@/data/gita/language';
import { ThemeProvider } from '@/theme/ThemeContext';
import { infinityRecitationMs } from '../japamRecitationTiming';

const mockPlayer = {
  isLoaded: true, loop: false, shouldCorrectPitch: false,
  pause: jest.fn(), play: jest.fn(), seekTo: jest.fn(() => Promise.resolve()),
  setPlaybackRate: jest.fn(),
};
let mockStatus = { isLoaded: true, duration: 134 };
jest.mock('expo-audio', () => ({
  useAudioPlayer: () => mockPlayer,
  useAudioPlayerStatus: () => mockStatus,
}));
jest.mock('@/audio/audioSession', () => ({ ensureBackgroundAudioMode: jest.fn() }));
jest.mock('@/audio/playbackArbiter', () => ({ claimPlayback: jest.fn(), registerStopper: () => () => {} }));

let tree: TestRenderer.ReactTestRenderer | undefined;
beforeEach(() => { jest.useFakeTimers(); jest.setSystemTime(10000); mockStatus = { isLoaded: true, duration: 134 }; });
afterEach(() => {
  act(() => tree?.unmount());
  tree = undefined;
  jest.clearAllTimers(); jest.useRealTimers(); jest.clearAllMocks();
});

test('recording cadence is duration per recitation at natural tempo, without applying speed twice', async () => {
  const cadence = jest.fn();
  const rate = jest.fn();
  const display = () => <ThemeProvider><JapamAudioPlayer mantraId="hare-krishna-mahamantra" lang="hi"
    rate={1.5} onRateChange={rate} onIteration={jest.fn()} onRecitationDurationChange={cadence} /></ThemeProvider>;
  await act(async () => { tree = TestRenderer.create(display()); });
  expect(cadence).toHaveBeenLastCalledWith('hare-krishna-mahamantra', 33500);
  expect(mockPlayer.setPlaybackRate).toHaveBeenLastCalledWith(33500 / 25125, 'high');
  act(() => tree!.root.findByType(RateStepper).props.onChange(1.4));
  expect(rate).toHaveBeenCalledWith(1.4);
  mockStatus = { isLoaded: true, duration: 0 };
  await act(async () => { tree!.update(display()); });
  expect(cadence).toHaveBeenCalledTimes(1);
});

test.each([[16, 4000, 4500, 750], [3.52, 880, 990, 250]])('recording %ss uses a proportional period, with one count owner', async (duration, baseline, period, sampleSlack) => {
  mockStatus = { isLoaded: true, duration }; // Four utterances per recording.
  const iteration = jest.fn();
  const cadence = jest.fn();
  const display = () => <ThemeProvider><JapamAudioPlayer mantraId="hare-krishna-mahamantra" lang="hi"
    rate={1} onIteration={iteration} onRecitationDurationChange={cadence} /></ThemeProvider>;
  await act(async () => { tree = TestRenderer.create(display()); });
  expect(mockPlayer.setPlaybackRate).toHaveBeenLastCalledWith(baseline / period, 'high');
  expect(mockPlayer.shouldCorrectPitch).toBe(true);
  expect(cadence).toHaveBeenLastCalledWith('hare-krishna-mahamantra', baseline);
  expect(infinityRecitationMs(['हरे कृष्ण'], 1, cadence.mock.calls[0][1])).toBe(period);
  await act(async () => { tree!.root.findAll(node => node.props.accessibilityLabel === 'Play auto-chant')[0].props.onPress(); });
  act(() => { jest.advanceTimersByTime(250); }); // Existing wall-clock reducer primes its clock.
  act(() => { jest.advanceTimersByTime(baseline); });
  expect(iteration).not.toHaveBeenCalled();
  act(() => { jest.advanceTimersByTime(sampleSlack); }); // Padded boundary plus one existing 250ms sample.
  expect(iteration).toHaveBeenCalledTimes(1);
  expect(iteration).toHaveBeenLastCalledWith(1);
  mockStatus = { isLoaded: true, duration: 0 }; // Native loop seams retain the padded rate.
  await act(async () => { tree!.update(display()); });
  expect(mockPlayer.setPlaybackRate).toHaveBeenLastCalledWith(baseline / period, 'high');
  expect(cadence).toHaveBeenCalledTimes(1);
});

test('alarm autoplay configures the padded native rate before the first play', async () => {
  mockStatus = { isLoaded: true, duration: 16 };
  await act(async () => { tree = TestRenderer.create(<ThemeProvider>
    <JapamAudioPlayer mantraId="hare-krishna-mahamantra" lang="en" autoPlay onIteration={jest.fn()} />
  </ThemeProvider>); });
  expect(mockPlayer.play).toHaveBeenCalledTimes(1);
  expect(mockPlayer.setPlaybackRate).toHaveBeenLastCalledWith(4000 / 4500, 'high');
  expect(mockPlayer.setPlaybackRate.mock.invocationCallOrder[0]).toBeLessThan(mockPlayer.play.mock.invocationCallOrder[0]);
});

test('silent Infinity retains tempo controls for mantras with no recording', async () => {
  const rate = jest.fn();
  await act(async () => { tree = TestRenderer.create(<ThemeProvider>
    <JapamAudioPlayer mantraId="om-namo-bhagavate-vasudevaya" lang="hi" rate={1} onRateChange={rate}
      showSilentTempo onIteration={jest.fn()} />
  </ThemeProvider>); });
  act(() => tree!.root.findAll(node => node.props.testID === 'japam-tempo-open')[0].props.onPress());
  const stepper = tree!.root.findByType(RateStepper);
  act(() => stepper.props.onChange(0.8));
  expect(rate).toHaveBeenCalledWith(0.8);
  expect(mockPlayer.play).not.toHaveBeenCalled();
});

test.each(['hi', 'en', 'gu', 'kn'] as Lang[])('Infinity speed opens and closes in %s without playing or counting', async lang => {
  const rate = jest.fn();
  const iteration = jest.fn();
  await act(async () => { tree = TestRenderer.create(<ThemeProvider>
    <JapamAudioPlayer mantraId="hare-krishna-mahamantra" lang={lang} rate={1} onRateChange={rate}
      showSilentTempo onIteration={iteration} />
  </ThemeProvider>); });
  act(() => tree!.root.findAll(node => node.props.testID === 'japam-tempo-open')[0].props.onPress());
  const stepper = tree!.root.findByType(RateStepper);
  expect(stepper.props).toMatchObject({ min: .5, max: 1.5, step: .1 });
  act(() => stepper.props.onChange(1.4));
  expect(rate).toHaveBeenCalledWith(1.4);
  act(() => tree!.root.findAll(node => node.props.testID === 'japam-tempo-close')[0].props.onPress());
  expect(tree!.root.findAll(node => node.props.testID === 'japam-tempo-open')[0].props.accessibilityState.expanded).toBe(false);
  expect(iteration).not.toHaveBeenCalled();
  expect(mockPlayer.play).not.toHaveBeenCalled();
});

test('switching recordings cannot reuse the previous file duration while the new clip loads', async () => {
  const cadence = jest.fn();
  const display = (id: string) => <ThemeProvider><JapamAudioPlayer mantraId={id} lang="en"
    onIteration={jest.fn()} onRecitationDurationChange={cadence} /></ThemeProvider>;
  await act(async () => { tree = TestRenderer.create(display('hare-krishna-mahamantra')); });
  mockStatus = { isLoaded: false, duration: 0 };
  await act(async () => { tree!.update(display('om-namah-shivaya')); });
  expect(cadence).not.toHaveBeenCalledWith('om-namah-shivaya', expect.anything());
});

test('a changed stopToken ends the chant session; the mount value never pauses', async () => {
  mockStatus = { isLoaded: true, duration: 16 };
  const iteration = jest.fn();
  const playing = jest.fn();
  const display = (stopToken: number) => <ThemeProvider><JapamAudioPlayer mantraId="hare-krishna-mahamantra" lang="en"
    rate={1} onIteration={iteration} onPlayingChange={playing} stopToken={stopToken} /></ThemeProvider>;
  await act(async () => { tree = TestRenderer.create(display(5)); });
  await act(async () => { tree!.root.findAll(node => node.props.accessibilityLabel === 'Play auto-chant')[0].props.onPress(); });
  expect(playing).toHaveBeenLastCalledWith(true);
  const pausesBefore = mockPlayer.pause.mock.calls.length;
  act(() => { jest.advanceTimersByTime(250 + 4500 + 750); });
  expect(iteration).toHaveBeenCalledTimes(1);
  await act(async () => { tree!.update(display(5)); }); // same token: nothing happens
  expect(mockPlayer.pause.mock.calls.length).toBe(pausesBefore);
  await act(async () => { tree!.update(display(6)); });
  expect(mockPlayer.pause.mock.calls.length).toBe(pausesBefore + 1);
  expect(playing).toHaveBeenLastCalledWith(false);
  expect(tree!.root.findAll(node => node.props.accessibilityLabel === 'Play auto-chant').length).toBeGreaterThan(0);
  act(() => { jest.advanceTimersByTime(20000); });
  expect(iteration).toHaveBeenCalledTimes(1);
});

test('rail layout is icon-only: speedometer above play, no text, same labels and ids', async () => {
  mockStatus = { isLoaded: true, duration: 16 };
  const rate = jest.fn();
  await act(async () => { tree = TestRenderer.create(<ThemeProvider>
    <JapamAudioPlayer layout="rail" mantraId="hare-krishna-mahamantra" lang="hi" rate={1} onRateChange={rate}
      onIteration={jest.fn()} />
  </ThemeProvider>); });
  const texts = () => tree!.root.findAllByType(Text).map(n => [n.props.children].flat().join(''));
  expect(texts()).not.toContain('चलाएँ');
  expect(texts().some(t => /×/.test(t))).toBe(false);
  expect(tree!.root.findAllByType(RateStepper)).toHaveLength(0);
  const play = () => tree!.root.findAll(n => n.props.testID === 'japam-play' && typeof n.props.onPress === 'function')[0];
  const speed = tree!.root.findAll(n => n.props.testID === 'japam-tempo-open' && typeof n.props.onPress === 'function')[0];
  expect(play().props.accessibilityLabel).toBe('Play auto-chant');
  expect(speed.props.accessibilityLabel).toContain('1.0×');
  // Order: speedometer first (top), then play.
  const order = tree!.root.findAll(n => ['japam-tempo-open', 'japam-play'].includes(n.props.testID) && typeof n.props.onPress === 'function')
    .map(n => n.props.testID);
  expect(order).toEqual(['japam-tempo-open', 'japam-play']);
  await act(async () => { play().props.onPress(); });
  expect(play().props.accessibilityLabel).toBe('Pause auto-chant');
  expect(texts()).not.toContain('विराम');
  // The speed sheet still owns rate changes.
  act(() => speed.props.onPress());
  act(() => tree!.root.findByType(RateStepper).props.onChange(1.2));
  expect(rate).toHaveBeenCalledWith(1.2);
});

test.each([[true, 1], [false, 0]])('rail without a recording dims play; speedometer only for silent Infinity (%s)', async (silent, speeds) => {
  await act(async () => { tree = TestRenderer.create(<ThemeProvider>
    <JapamAudioPlayer layout="rail" mantraId="om-namo-bhagavate-vasudevaya" lang="hi" rate={1} onRateChange={jest.fn()}
      showSilentTempo={silent} onIteration={jest.fn()} />
  </ThemeProvider>); });
  const play = tree!.root.findAll(n => n.props.testID === 'japam-play' && n.props.accessibilityLabel)[0];
  expect(play.props.accessibilityLabel).toBe('Audio not available');
  expect(play.props.accessibilityState).toEqual({ disabled: true });
  expect(tree!.root.findAllByType(Text).map(n => [n.props.children].flat().join(''))).not.toContain('इस मंत्र की ध्वनि उपलब्ध नहीं है');
  expect(tree!.root.findAll(n => n.props.testID === 'japam-tempo-open' && typeof n.props.onPress === 'function')).toHaveLength(speeds);
  expect(mockPlayer.play).not.toHaveBeenCalled();
});

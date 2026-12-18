jest.mock('@/analytics/eventBus', () => ({
  emitEvent: jest.fn(),
  flushEvents: jest.fn(),
  resumeEventDelivery: jest.fn(),
}));
// Run the idle task synchronously so the mount effect is observable (overridable).
jest.mock('@/utils/runWhenIdle', () => ({
  runWhenIdle: jest.fn((fn?: () => void) => {
    fn?.();
    return { cancel: jest.fn() };
  }),
}));

import { AppState } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import AnalyticsFlusher from '../AnalyticsFlusher';
import { emitEvent, flushEvents } from '@/analytics/eventBus';
import { runWhenIdle } from '@/utils/runWhenIdle';

describe('<AnalyticsFlusher />', () => {
  afterEach(() => jest.clearAllMocks());

  it('emits app_start + app_open, flushes, and renders nothing', () => {
    let tree: TestRenderer.ReactTestRenderer | undefined;
    act(() => {
      tree = TestRenderer.create(<AnalyticsFlusher />);
    });
    expect(emitEvent).toHaveBeenCalledWith('app_start', { params: { type: 'cold' } });
    expect(emitEvent).toHaveBeenCalledWith('app_open');
    expect(flushEvents).toHaveBeenCalled();
    expect(tree?.toJSON()).toBeNull();
    act(() => tree?.unmount());
  });

  it('captures app_open even if the UI never goes idle (runWhenIdle never fires)', () => {
    // Simulate a busy startup: the idle task is scheduled but never runs.
    (runWhenIdle as jest.Mock).mockImplementationOnce(() => ({ cancel: jest.fn() }));
    let tree: TestRenderer.ReactTestRenderer | undefined;
    act(() => {
      tree = TestRenderer.create(<AnalyticsFlusher />);
    });
    expect(emitEvent).toHaveBeenCalledWith('app_start', { params: { type: 'cold' } });
    expect(emitEvent).toHaveBeenCalledWith('app_open'); // emitted directly, not gated on idle
    expect(flushEvents).not.toHaveBeenCalled(); // flush was gated; idle never fired
    act(() => tree?.unmount());
  });

  it('flushes when the app leaves the foreground (short session / user exits)', () => {
    let handler: ((s: string) => void) | undefined;
    const spy = jest.spyOn(AppState, 'addEventListener').mockImplementation((_event, cb) => {
      handler = cb as (s: string) => void;
      return { remove: jest.fn() } as ReturnType<typeof AppState.addEventListener>;
    });
    let tree: TestRenderer.ReactTestRenderer | undefined;
    act(() => {
      tree = TestRenderer.create(<AnalyticsFlusher />);
    });
    (flushEvents as jest.Mock).mockClear();
    act(() => handler?.('active'));
    act(() => handler?.('background'));
    expect(flushEvents).toHaveBeenCalled();
    act(() => tree?.unmount());
    spy.mockRestore();
  });
});

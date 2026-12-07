jest.mock('@/analytics/eventBus', () => ({
  emitEvent: jest.fn(),
  flushEvents: jest.fn(),
}));
// Run the idle task synchronously so the mount effect is observable.
jest.mock('@/utils/runWhenIdle', () => ({
  runWhenIdle: (fn: () => void) => {
    fn();
    return { cancel: jest.fn() };
  },
}));

import { AppState } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import AnalyticsFlusher from '../AnalyticsFlusher';
import { emitEvent, flushEvents } from '@/analytics/eventBus';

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

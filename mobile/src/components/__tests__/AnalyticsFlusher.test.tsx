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
});

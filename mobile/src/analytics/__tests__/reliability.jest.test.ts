jest.mock('../eventBus', () => ({ emitEvent: jest.fn() }));

import { installReliabilityHandlers, __resetReliability, codeHash } from '../reliability';
import { emitEvent } from '../eventBus';

type Handler = (error: unknown, isFatal?: boolean) => void;

describe('reliability handlers', () => {
  let prior: jest.Mock;
  let current: Handler;

  beforeEach(() => {
    __resetReliability();
    jest.clearAllMocks();
    prior = jest.fn();
    current = prior;
    (globalThis as unknown as { ErrorUtils: unknown }).ErrorUtils = {
      getGlobalHandler: () => current,
      setGlobalHandler: (h: Handler) => {
        current = h;
      },
    };
  });

  it('emits js_error (name + hash, no message) then delegates to the prior handler', () => {
    installReliabilityHandlers();
    const err = new Error('secret user text that must not be stored');
    current(err, true);

    expect(emitEvent).toHaveBeenCalledWith('js_error', {
      params: { name: 'Error', code_hash: expect.any(String) },
    });
    // The raw message is never passed to the event.
    const payload = (emitEvent as jest.Mock).mock.calls[0][1];
    expect(JSON.stringify(payload)).not.toContain('secret user text');
    // Never swallows: the previously-installed handler still runs.
    expect(prior).toHaveBeenCalledWith(err, true);
  });

  it('installs only once', () => {
    installReliabilityHandlers();
    const afterFirst = current;
    installReliabilityHandlers();
    expect(current).toBe(afterFirst);
  });

  it('codeHash is deterministic and reveals nothing', () => {
    expect(codeHash('abc')).toBe(codeHash('abc'));
    expect(codeHash('abc')).not.toBe(codeHash('abd'));
  });
});

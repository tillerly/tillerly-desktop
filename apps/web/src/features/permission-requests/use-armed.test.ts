import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ARMED_AFTER_MS, useArmed } from './use-armed';

// `useArmed`: a request's answers on a moment after it is shown, off while one is on its way, on again
// once it is refused — and those of a request shown meanwhile left as they are.
describe('useArmed', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const armedSoon = (): void => {
    act(() => {
      vi.advanceTimersByTime(ARMED_AFTER_MS);
    });
  };

  test('Given a request shown, when its answer is sent and refused, then its answers are off, then on again', () => {
    const { result } = renderHook(() => useArmed('request-1'));
    expect(result.current.armed).toBe(false);
    armedSoon();
    expect(result.current.armed).toBe(true);

    act(() => result.current.disarm());
    expect(result.current.armed).toBe(false);
    act(() => result.current.rearm());
    expect(result.current.armed).toBe(true);
  });

  test('Given an answer refused once another request took its place, when the first is offered again, then the one shown keeps its answers on', () => {
    const { result, rerender } = renderHook(({ id }) => useArmed(id), {
      initialProps: { id: 'request-1' },
    });
    armedSoon();
    act(() => result.current.disarm());
    const { rearm } = result.current;
    rerender({ id: 'request-2' });
    armedSoon();

    act(() => rearm());

    expect(result.current.armed).toBe(true);
  });
});

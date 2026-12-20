import { fireEvent, render, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { HELD_FRAMES, useOneAtATime } from './use-one-at-a-time';

// One press at a time: a handler run once for a double press, and again once its frames are drawn;
// BusyButton's press the same, before its request shows.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame'] });
});

afterEach(() => {
  vi.useRealTimers();
});

const drawFrames = (frames: number): void => {
  for (let frame = 0; frame < frames; frame += 1) {
    vi.advanceTimersToNextFrame();
  }
};

describe('useOneAtATime', () => {
  test('Given two presses in one moment, when the handler is guarded, then it runs once, with the first press', () => {
    const handler = vi.fn<(body: string) => void>();
    const { result } = renderHook(() => useOneAtATime(handler));

    result.current('first');
    result.current('second');

    expect(handler.mock.calls).toEqual([['first']]);
  });

  test('Given a press, when its frames are drawn, then another is taken; one frame early it is not', () => {
    const handler = vi.fn<(body: string) => void>();
    const { result } = renderHook(() => useOneAtATime(handler));

    result.current('first');
    drawFrames(HELD_FRAMES - 1);
    result.current('too early');
    drawFrames(1);
    result.current('later');

    expect(handler.mock.calls).toEqual([['first'], ['later']]);
  });
});

describe('BusyButton', () => {
  test('Given a double click, when its request has not shown yet, then it fires once', () => {
    const onClick = vi.fn();
    const { getByRole } = render(<BusyButton onClick={onClick}>Start planning</BusyButton>);

    fireEvent.click(getByRole('button', { name: 'Start planning' }));
    fireEvent.click(getByRole('button', { name: 'Start planning' }));

    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

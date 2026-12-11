import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  clientOf,
  followStart,
  handsOff,
  handsOffOf,
  openThisMachine,
  outsideLinkOf,
  showStartCopy,
  tryAgainStart,
} from './desktop';

// The dashboard in Tillerly Desktop (D180): the bridge's presence says it, and This machine
// opens through it alone.
const withBridge = (openThisMachine: () => void): void => {
  vi.stubGlobal('tillerlyDesktop', { openThisMachine });
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('lib/desktop', () => {
  test('Given a browser, then the dashboard is not in the application, and openThisMachine does nothing', () => {
    expect(clientOf()).toBe('browser');
    expect(() => openThisMachine()).not.toThrow();
  });

  test('Given the application’s bridge, then the dashboard is in it, and openThisMachine calls it', () => {
    const opened = vi.fn();
    withBridge(opened);

    expect(clientOf()).toBe('desktop');
    openThisMachine();
    expect(opened).toHaveBeenCalledOnce();
  });

  test('Given a browser, when this machine’s API’s start is followed, Try again or Show the copy asked, then nothing is told and nothing throws', () => {
    const told = vi.fn();

    const stop = followStart(told);
    tryAgainStart();
    showStartCopy();
    stop();

    expect(told).not.toHaveBeenCalled();
  });

  test('Given a link’s token, then the application’s link keeps it in the fragment', () => {
    expect(outsideLinkOf('join', 'abc')).toBe('tillerly://join#abc');
    expect(outsideLinkOf('password', 'xyz')).toBe('tillerly://password#xyz');
  });

  test('Given a build that is not the hosted one (development, the end-to-end specs), then no page hands off', () => {
    expect(handsOff()).toBe(false);
  });

  test('Given the hosted build, then a page hands off in a browser, never in the application', () => {
    expect(handsOffOf(true, 'browser')).toBe(true);
    expect(handsOffOf(true, 'desktop')).toBe(false);
    expect(handsOffOf(false, 'browser')).toBe(false);
  });
});

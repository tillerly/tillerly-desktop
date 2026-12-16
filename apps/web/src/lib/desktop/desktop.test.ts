import { afterEach, describe, expect, test, vi } from 'vitest';
import { desktopMachine } from '@/mocks/fixtures/machine';
import { stubDesktopBridge } from '@/test/desktop-bridge';
import {
  clientOf,
  changeMachine,
  followMachine,
  followStart,
  handsOff,
  handsOffOf,
  outsideLinkOf,
  showStartCopy,
  tryAgainStart,
} from './desktop';

// The dashboard in Tillerly Desktop (D180): the bridge's presence says it, and the person's machine is
// read and changed through it alone (D206).

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('lib/desktop', () => {
  test('Given a browser, then the dashboard is not in the application: no machine is told, and a change of it is not done', async () => {
    const told = vi.fn();

    expect(clientOf()).toBe('browser');
    followMachine(told)();
    expect(told).not.toHaveBeenCalled();
    expect(await changeMachine({ kind: 'remove_cache', path: '/opt/acme' })).toBe(false);
  });

  test('Given the application’s bridge, then the dashboard is in it, told its machine and answered each change', async () => {
    const bridge = stubDesktopBridge(desktopMachine());
    const told = vi.fn();

    expect(clientOf()).toBe('desktop');
    followMachine(told);
    expect(told).toHaveBeenCalledWith(desktopMachine());
    expect(await changeMachine({ kind: 'remove_cache', path: '/opt/acme' })).toBe(true);
    expect(bridge.asked.changes).toEqual([{ kind: 'remove_cache', path: '/opt/acme' }]);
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

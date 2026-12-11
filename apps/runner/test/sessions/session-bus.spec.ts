import { describe, expect, test } from 'vitest';
import { SessionBusUtils } from '../../src/sessions/utils/session-bus.utils';

// What of the user's session a confined session never reads: on Linux, the session bus — through
// which the Secret Service hands an unlocked keychain's items to any process of the user — and
// gnome-keyring's folder; nothing elsewhere.

const sessionBus = new SessionBusUtils();

describe('SessionBusUtils.pathsOf', () => {
  test('Given Linux and the runtime folder its environment names, then the bus and the keyring’s folder there are denied, once', () => {
    expect(
      sessionBus.pathsOf({ platform: 'linux', uid: 1000, runtimeDir: '/run/user/1000' }),
    ).toEqual(['/run/user/1000/bus', '/run/user/1000/keyring']);
  });

  test('Given Linux and no runtime folder named, then those of /run/user/<uid> are, where a process finds the bus with no variable', () => {
    expect(sessionBus.pathsOf({ platform: 'linux', uid: 1001, runtimeDir: undefined })).toEqual([
      '/run/user/1001/bus',
      '/run/user/1001/keyring',
    ]);
  });

  test('Given Linux and a runtime folder elsewhere, then both folders’ bus and keyring are: an agent could name either', () => {
    expect(
      sessionBus.pathsOf({ platform: 'linux', uid: 1000, runtimeDir: '/tmp/runtime-ada' }),
    ).toEqual([
      '/run/user/1000/bus',
      '/run/user/1000/keyring',
      '/tmp/runtime-ada/bus',
      '/tmp/runtime-ada/keyring',
    ]);
  });

  test('Given macOS, then nothing is denied: it has no session bus, its keychain asking the person when another binary reads an item', () => {
    expect(
      sessionBus.pathsOf({ platform: 'darwin', uid: 501, runtimeDir: '/run/user/501' }),
    ).toEqual([]);
  });
});

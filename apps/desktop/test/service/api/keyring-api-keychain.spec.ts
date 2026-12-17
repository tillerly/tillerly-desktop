import { beforeEach, describe, expect, test, vi } from 'vitest';
import { ErrorUtils } from '../../../src/common/utils/error.utils';
import { KeyringApiKeychain } from '../../../src/service/api/keyring-api-keychain.adapter';

// The system's keychain as the API's service reads it through @napi-rs/keyring, the module stood in
// for: the Secret Service asked for by name on Linux, never the kernel's keyring it falls back to
// (D211); and each of the module's refusals told apart, missing or locked, by the words it said on a
// Linux — with no session bus, with none at its address, with no Secret Service on it (dbus-daemon's
// words, then dbus-broker's, Fedora's bus), and locked.

const entry = vi.hoisted(() => ({ asked: [] as object[], refuses: null as string | null }));

vi.mock('@napi-rs/keyring', () => ({
  Entry: class {
    constructor(service: string, account: string, options: object) {
      entry.asked.push({ service, account, options });
    }

    getPassword(): string | null {
      if (entry.refuses !== null) throw new Error(entry.refuses);
      return null;
    }
  },
}));

const keychain = new KeyringApiKeychain(new ErrorUtils());

describe('The system’s keychain, read before the API starts', () => {
  beforeEach(() => {
    entry.asked = [];
    entry.refuses = null;
  });

  test('Given a keychain that answers, when it is read, then nothing is refused, and on Linux it is the Secret Service or nothing', () => {
    expect(keychain.refusalOf()).toBeNull();
    expect(entry.asked).toEqual([
      {
        service: 'app.tillerly.desktop',
        account: 'local-secret',
        options: { linux: { store: 'secret-service' } },
      },
    ]);
  });

  test.each([
    'Platform failure: DBus error: Using X11 for dbus-daemon autolaunch was disabled at compile time, set your DBUS_SESSION_BUS_ADDRESS instead',
    'Platform failure: DBus error: Failed to connect to socket /run/user/1000/bus: No such file or directory',
    'Platform failure: DBus error: The name org.freedesktop.secrets was not provided by any .service files',
    'Platform failure: DBus error: The name is not activatable',
  ])('Given a Linux with no Secret Service (%s), when it is read, then it is missing', (said) => {
    entry.refuses = said;

    expect(keychain.refusalOf()).toEqual({ kind: 'missing', said });
  });

  test('Given a keychain locked, its unlock prompt dismissed, when it is read, then it is locked', () => {
    const said = "Couldn't access platform storage: Secret Service: unlock prompt was dismissed";
    entry.refuses = said;

    expect(keychain.refusalOf()).toEqual({ kind: 'locked', said });
  });
});

import type { KeychainAccount } from '../config.types';

// The system's keychain (D184): where the API on a person's machine keeps its secrets — the
// Keychain on macOS, the Secret Service on Linux —, read inside its process at the start, never handed
// to it as variables. Every item is of the service KEYCHAIN_SERVICE, named by its account. One
// adapter, KeyringKeychain; the tests stand a double in its place, and never write the real keychain.
export abstract class Keychain {
  // The item's secret; null when there is none.
  abstract read(account: KeychainAccount): string | null;

  // The item written, replacing the one there was.
  abstract write(account: KeychainAccount, secret: string): void;
}

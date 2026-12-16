import type { KeychainBackend } from './sign-in.types';

// The machine's keychain as the application uses it: Electron's safeStorage, its key in macOS's
// Keychain or libsecret/kwallet, behind a port so that what is kept, and where, is tested without
// Electron. Asynchronous: the synchronous calls of safeStorage are deprecated from Electron 45 on.
export abstract class Keychain {
  // What would keep the key: the system's keychain, or nothing (Linux with no keyring).
  abstract backend(): Promise<KeychainBackend>;

  abstract encrypt(text: string): Promise<Buffer>;

  // Refused when the ciphertext is not one this keychain made: another user's, another machine's.
  abstract decrypt(ciphertext: Buffer): Promise<string>;
}

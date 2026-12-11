import { Injectable } from '@nestjs/common';
import { safeStorage } from 'electron';
import { Keychain } from './keychain.port';
import type { KeychainBackend } from './sign-in.types';

// Electron's safeStorage: on macOS its key in the Keychain, as "Tillerly Safe Storage" (the
// application's name, main.ts), on Linux in libsecret or kwallet. Where Linux has none it falls back to
// basic_text — a key written in its own code, which obscures and protects nothing — and where
// encryption is not available at all, the same: the token is then kept in memory only, never written.
@Injectable()
export class ElectronKeychain extends Keychain {
  async backend(): Promise<KeychainBackend> {
    if (!(await safeStorage.isAsyncEncryptionAvailable())) {
      return 'basic_text';
    }
    return process.platform === 'linux' && safeStorage.getSelectedStorageBackend() === 'basic_text'
      ? 'basic_text'
      : 'system';
  }

  encrypt(text: string): Promise<Buffer> {
    return safeStorage.encryptStringAsync(text);
  }

  async decrypt(ciphertext: Buffer): Promise<string> {
    return (await safeStorage.decryptStringAsync(ciphertext)).result;
  }
}

import { Keychain } from './keychain.port';
import type { KeychainBackend } from './sign-in.types';

// The desktop sign-in's keychain in the end-to-end tests: a machine that has a keyring, whatever the
// machine — the Linux runner the tests run on in CI has none, and safeStorage there answers
// basic_text —, its ciphertext still the system keychain's (safeStorage). Chosen with the tests'
// keychain (TILLERLY_TEST_KEYCHAIN, LocalSecretChoiceUtils), never in Tillerly Desktop installed.
export class TestKeychain extends Keychain {
  constructor(private readonly system: Keychain) {
    super();
  }

  backend(): Promise<KeychainBackend> {
    return Promise.resolve('system');
  }

  encrypt(text: string): Promise<Buffer> {
    return this.system.encrypt(text);
  }

  decrypt(ciphertext: Buffer): Promise<string> {
    return this.system.decrypt(ciphertext);
  }
}

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { KEYCHAIN_ACCOUNTS, TEST_KEYCHAIN_MODE } from '../config.constants';
import type { KeychainAccount } from '../config.types';
import { testKeychainFileSchema } from '../config.validators';
import { Keychain } from './keychain.port';

// The end-to-end tests' keychain: a JSON file of the items by their
// account, 0600, which the local stack names in TILLERLY_TEST_KEYCHAIN and Tillerly Desktop's main
// process reads too — never the system's keychain, which no test may reach. Chosen by
// KeychainChoiceUtils, never by the installed API.
export class FileKeychain extends Keychain {
  constructor(private readonly path: string) {
    super();
  }

  read(account: KeychainAccount): string | null {
    return this.items()[KEYCHAIN_ACCOUNTS[account]] ?? null;
  }

  write(account: KeychainAccount, secret: string): void {
    const item = KEYCHAIN_ACCOUNTS[account];
    const kept = Object.entries(this.items()).filter(([name]) => name !== item);
    writeFileSync(this.path, JSON.stringify(Object.fromEntries(kept.concat([[item, secret]]))), {
      mode: TEST_KEYCHAIN_MODE,
    });
  }

  // The file's items; none while it is not there.
  private items(): Record<string, string> {
    return existsSync(this.path)
      ? testKeychainFileSchema.parse(JSON.parse(readFileSync(this.path, 'utf8')))
      : {};
  }
}

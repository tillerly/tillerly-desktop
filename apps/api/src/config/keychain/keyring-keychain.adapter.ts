import { Injectable } from '@nestjs/common';
import { Entry } from '@napi-rs/keyring';
import { KEYCHAIN_ACCOUNTS, KEYCHAIN_SERVICE } from '../config.constants';
import type { KeychainAccount } from '../config.types';
import { Keychain } from './keychain.port';

// The keychain through @napi-rs/keyring: an item it makes trusts the binary that made it — the
// application's, which runs the API as Node —, so that a confined session reading it is asked by a
// dialog, where an item of `security` was read silently. Only ever reached when TILLERLY_SECRETS is
// keychain: the API on a person's machine.
@Injectable()
export class KeyringKeychain extends Keychain {
  read(account: KeychainAccount): string | null {
    return this.entryOf(account).getPassword();
  }

  write(account: KeychainAccount, secret: string): void {
    this.entryOf(account).setPassword(secret);
  }

  private entryOf(account: KeychainAccount): Entry {
    return new Entry(KEYCHAIN_SERVICE, KEYCHAIN_ACCOUNTS[account]);
  }
}

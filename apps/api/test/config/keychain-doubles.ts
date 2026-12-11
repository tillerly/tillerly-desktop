import { Keychain } from '../../src/config/keychain/keychain.port';
import type { KeychainAccount } from '../../src/config/config.types';

// The keychain's doubles (D184): no test ever reads or writes the system's keychain.

// A keychain held in memory: the items it is given, and every one written, in order.
export class MemoryKeychain extends Keychain {
  readonly written: KeychainAccount[] = [];
  private readonly items: Map<KeychainAccount, string>;

  constructor(items: ReadonlyMap<KeychainAccount, string> = new Map()) {
    super();
    this.items = new Map(items);
  }

  read(account: KeychainAccount): string | null {
    return this.items.get(account) ?? null;
  }

  write(account: KeychainAccount, secret: string): void {
    this.written.push(account);
    this.items.set(account, secret);
  }
}

// A keychain no test may reach: an API whose secrets are its environment's never asks it.
export class UntouchedKeychain extends Keychain {
  read(account: KeychainAccount): string | null {
    throw new Error(`the keychain was read: ${account}`);
  }

  write(account: KeychainAccount): void {
    throw new Error(`the keychain was written: ${account}`);
  }
}

import { Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import {
  CREDENTIALS_KEY_BYTES,
  LOCAL_DATABASE_NAME,
  LOCAL_DATABASE_USER,
  LOCAL_SECRET_BYTES,
  PLATFORM_TOKEN_BYTES,
  TOKEN_KEY_BYTES,
} from '../config.constants';
import type { KeychainAccount } from '../config.types';
import { Keychain } from '../keychain/keychain.port';

// The API's secrets on a person's machine (D184), read from the system's keychain inside its
// process — never from its environment, which `ps eww` shows to every process of the user. A secret
// missing is made at the first start, with random bytes, and written there: the service may then start
// before the application was ever opened — and its database's URL, which holds no secret. Never
// logged, never in an error.
@Injectable()
export class KeychainSecretsUtils {
  // How each secret is made: the keys and the platform's token as their variables are written
  // (base64, config.validators.ts), the local secret in base64url.
  private readonly makers: Record<KeychainAccount, () => string> = {
    tokenKey: () => randomBytes(TOKEN_KEY_BYTES).toString('base64'),
    credentialsKey: () => randomBytes(CREDENTIALS_KEY_BYTES).toString('base64'),
    platformToken: () => randomBytes(PLATFORM_TOKEN_BYTES).toString('base64'),
    localSecret: () => randomBytes(LOCAL_SECRET_BYTES).toString('base64url'),
  };

  constructor(private readonly keychain: Keychain) {}

  // The account's secret; made and written when the keychain has none.
  secretOf(account: KeychainAccount): string {
    return this.keychain.read(account) ?? this.made(account);
  }

  // The URL of the API's own PostgreSQL (D184): its role and database on the Unix socket of the folder
  // named, with no password — PostgreSQL authenticates the API by peer there; no
  // TCP port, nothing listening on the network.
  databaseUrlOf(socket: string): string {
    return `postgresql://${LOCAL_DATABASE_USER}@localhost/${LOCAL_DATABASE_NAME}?host=${encodeURIComponent(socket)}`;
  }

  private made(account: KeychainAccount): string {
    const secret = this.makers[account]();
    this.keychain.write(account, secret);
    return secret;
  }
}

import { Inject, Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { APP_CONFIG } from '../config/app-config';
import { CREDENTIALS_KEY_BYTES } from '../config/config.constants';
import type { AppConfig } from '../config/config.interface';
import type { CredentialsKeySource } from '../config/config.types';
import { SecretBoxUtils } from './utils/secret-box.utils';

// Encrypts the credentials stored in the database. Online the key is given in the environment and
// never written (D127); in development it is created on first start in the data directory, readable by
// the current user only. Losing it makes the stored credentials unreadable.
@Injectable()
export class CryptoService {
  private readonly key: Buffer;

  constructor(
    @Inject(APP_CONFIG) config: AppConfig,
    private readonly box: SecretBoxUtils,
  ) {
    this.key = CryptoService.keyOf(config.credentialsKey);
  }

  encrypt(plaintext: string): string {
    return this.box.encrypt({ key: this.key, plaintext });
  }

  // The plaintext, or null when the value was sealed by another key, altered, or is not a sealed
  // value at all. Never the reason: it is the same for the caller, and may quote what it read.
  decrypt(value: string): string | null {
    try {
      return this.box.decrypt({ key: this.key, value });
    } catch {
      return null;
    }
  }

  // The key its source gives: the variable's bytes, checked by the configuration, or the file's.
  private static keyOf(source: CredentialsKeySource): Buffer {
    switch (source.kind) {
      case 'variable':
        return source.key;
      case 'file':
        return CryptoService.loadOrCreateKey(source.path);
      default: {
        const exhaustive: never = source;
        return exhaustive;
      }
    }
  }

  private static loadOrCreateKey(path: string): Buffer {
    if (existsSync(path)) {
      return Buffer.from(readFileSync(path, 'utf8').trim(), 'base64');
    }
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    const key = randomBytes(CREDENTIALS_KEY_BYTES);
    writeFileSync(path, key.toString('base64'), { mode: 0o600 });
    chmodSync(path, 0o600);
    return key;
  }
}

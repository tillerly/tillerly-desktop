import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';
import { CryptoService } from '../../src/common/crypto.service';
import { SecretBoxUtils } from '../../src/common/utils/secret-box.utils';
import { CREDENTIALS_KEY_FILE } from '../../src/config/config.constants';
import type { AppConfig } from '../../src/config/config.interface';
import type { CredentialsKeySource } from '../../src/config/config.types';
import { TEST_CREDENTIALS_KEY } from './test-config';

// Where the key of the stored credentials comes from (D127): the environment's bytes in production, no
// file written; secret.key of the data directory in development, made at the first start.

const box = new SecretBoxUtils();
const directories: string[] = [];

// An empty data directory of the test's own, never the machine user's.
const dataDir = (): string => {
  const dir = mkdtempSync(join(tmpdir(), 'tillerly-crypto-'));
  directories.push(dir);
  return dir;
};

const cryptoOf = (credentialsKey: CredentialsKeySource): CryptoService =>
  new CryptoService({ credentialsKey } as AppConfig, box);

afterEach(() => {
  directories.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true }));
});

describe('CryptoService, the key given in the environment (production)', () => {
  test('Given the key of TILLERLY_CREDENTIALS_KEY, when a secret is encrypted, then that key opens it, and no file is written', () => {
    // given
    const dir = dataDir();

    // when
    const value = cryptoOf({ kind: 'variable', key: TEST_CREDENTIALS_KEY }).encrypt('a token');

    // then
    expect(box.decrypt({ key: TEST_CREDENTIALS_KEY, value })).toBe('a token');
    expect(readdirSync(dir)).toEqual([]);
  });
});

describe('CryptoService, the key in a file (development)', () => {
  test('Given no secret.key, when the service starts, then it makes one of 32 bytes, readable by its user only', () => {
    // given
    const path = join(dataDir(), CREDENTIALS_KEY_FILE);

    // when
    const value = cryptoOf({ kind: 'file', path }).encrypt('a token');

    // then
    const key = Buffer.from(readFileSync(path, 'utf8'), 'base64');
    expect(key.length).toBe(32);
    expect(statSync(path).mode & 0o777).toBe(0o600);
    expect(box.decrypt({ key, value })).toBe('a token');
  });

  test('Given a secret.key made at an earlier start, when the service starts again, then it reads the same key', () => {
    // given
    const path = join(dataDir(), CREDENTIALS_KEY_FILE);
    const value = cryptoOf({ kind: 'file', path }).encrypt('a token');

    // when
    const again = cryptoOf({ kind: 'file', path });

    // then
    expect(existsSync(path)).toBe(true);
    expect(again.decrypt(value)).toBe('a token');
  });
});

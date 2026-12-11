import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';
import type { KeychainFacts } from '../../src/config/config.interface';
import type { KeychainKind } from '../../src/config/config.types';
import { FileKeychain } from '../../src/config/keychain/file-keychain.adapter';
import { KeychainChoiceUtils } from '../../src/config/utils/keychain-choice.utils';

// The end-to-end tests' keychain: chosen only when the environment names
// its file and no Electron runs the process — the installed API is always run by Electron's binary —,
// and kept in a 0600 file under the items' own names, which Tillerly Desktop's main process reads too.

const TEST_FILE = '/tmp/acme-keychain.json';

describe('KeychainChoiceUtils', () => {
  test.each<[string, KeychainFacts, KeychainKind]>([
    [
      'a file named, plain Node (the local stack)',
      { testKeychain: TEST_FILE, electron: null },
      'test_file',
    ],
    [
      'a file named, Electron as Node (the installed API)',
      { testKeychain: TEST_FILE, electron: '45.4.1' },
      'system',
    ],
    ['no file, plain Node', { testKeychain: null, electron: null }, 'system'],
    ['no file, Electron as Node', { testKeychain: null, electron: '45.4.1' }, 'system'],
  ])('Given %s, when the keychain is chosen, then it is %s', (_case, facts, kind) => {
    expect(new KeychainChoiceUtils().kindOf(facts)).toBe(kind);
  });
});

describe('FileKeychain', () => {
  let folder = '';

  afterEach(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  test('Given no file, when an item is read then written twice, then none is read first, the last written is read, its account named as the keychain names it, and the file is 0600', () => {
    folder = mkdtempSync(join(tmpdir(), 'tl3-keychain-'));
    const path = join(folder, 'keychain.json');
    const keychain = new FileKeychain(path);

    expect(keychain.read('localSecret')).toBeNull();
    keychain.write('localSecret', 'first');
    keychain.write('tokenKey', 'key');
    keychain.write('localSecret', 'second');

    expect(keychain.read('localSecret')).toBe('second');
    expect(keychain.read('tokenKey')).toBe('key');
    expect(JSON.parse(readFileSync(path, 'utf8'))).toEqual({
      'token-key': 'key',
      'local-secret': 'second',
    });
    expect(statSync(path).mode & 0o777).toBe(0o600);
  });
});

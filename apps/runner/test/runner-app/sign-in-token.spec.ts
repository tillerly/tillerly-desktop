import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, stat, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { JsonFileService } from '../../src/common/json-file.service';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import type { RunnerConfig } from '../../src/config/config.interface';
import { SignInTokenService } from '../../src/runner-app/sign-in/sign-in-token.service';
import type { KeychainBackend } from '../../src/runner-app/sign-in/sign-in.types';
import { KeychainInMemory } from './app-fakes';

// The desktop sign-in's token (D180): kept with the keychain across starts, its ciphertext alone in
// a 0600 file; in memory only where the machine has no keyring; forgotten with its file.
const TOKEN = 'desktop-sign-in-token-of-bea';

let dataDir: string;

const started = async (backend: KeychainBackend = 'system'): Promise<SignInTokenService> => {
  const tokens = new SignInTokenService(
    new KeychainInMemory(backend),
    new JsonFileService(),
    new OptionalUtils(),
    { dataDir } as RunnerConfig,
  );
  await tokens.onModuleInit();
  return tokens;
};

const file = (): string => join(dataDir, 'runner', 'sign-in.json');

beforeEach(async () => {
  dataDir = await mkdtemp(join(tmpdir(), 'tl-sign-in-'));
});

afterEach(async () => {
  await rm(dataDir, { recursive: true, force: true });
});

describe('SignInTokenService', () => {
  test('Given a keychain, when a token is kept, then the next start holds it, from a 0600 file that never holds it in clear', async () => {
    await (await started()).keep(TOKEN);

    const text = await readFile(file(), 'utf8');
    expect(text).not.toContain(TOKEN);
    expect((await stat(file())).mode & 0o777).toBe(0o600);
    const again = await started();
    expect(again.token()).toBe(TOKEN);
    expect(again.keeping.value).toBe('keychain');
  });

  test('Given no keyring (basic_text), when a token is kept, then it is held in memory only: no file, and the next start holds none', async () => {
    const tokens = await started('basic_text');
    await tokens.keep(TOKEN);

    expect(tokens.token()).toBe(TOKEN);
    expect(tokens.keeping.value).toBe('memory');
    expect(existsSync(file())).toBe(false);
    expect((await started('basic_text')).token()).toBeNull();
  });

  test('Given a token kept, when it is forgotten, then none is held and its file is gone', async () => {
    const tokens = await started();
    const seen: boolean[] = [];
    tokens.signedIn.subscribe((signedIn) => seen.push(signedIn));
    await tokens.keep(TOKEN);
    await tokens.forget();

    expect(tokens.token()).toBeNull();
    expect(existsSync(file())).toBe(false);
    expect(seen).toEqual([false, true, false]);
  });

  test('Given a file this keychain did not write, when the application starts, then it holds no token: the person signs in again', async () => {
    await mkdir(join(dataDir, 'runner'), { recursive: true });
    await writeFile(
      file(),
      JSON.stringify({ ciphertext: Buffer.from('another key').toString('base64') }),
    );

    expect((await started()).token()).toBeNull();
  });
});

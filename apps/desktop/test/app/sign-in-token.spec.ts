import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, stat, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { JsonFileService } from '../../src/common/json-file.service';
import type { RunnerConfig } from '../../src/config/config.interface';
import { SignInTokenService } from '../../src/app/sign-in/sign-in-token.service';
import type { KeychainBackend } from '../../src/app/sign-in/sign-in.types';
import { CIPHERTEXT_ENCODING } from '../../src/app/sign-in/sign-in.constants';
import { signInFileSchema } from '../../src/app/sign-in/sign-in.validators';
import { TestKeychain } from '../../src/app/sign-in/test-keychain.adapter';
import { KeychainInMemory } from './app-fakes';

// The desktop sign-in's token (D180): kept with the keychain across starts, its ciphertext alone in
// a 0600 file; in memory only where the machine has no keyring; forgotten with its file. And given for
// the control plane that issued it only, the next starts' included.
const TOKEN = 'desktop-sign-in-token-of-bea';
const ISSUER = 'https://tillerly.acme.example';

let dataDir: string;

const started = async (backend: KeychainBackend = 'system'): Promise<SignInTokenService> => {
  const tokens = new SignInTokenService(new KeychainInMemory(backend), new JsonFileService(), {
    dataDir,
  } as RunnerConfig);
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
    await (await started()).keep({ token: TOKEN, controlPlane: ISSUER });

    const text = await readFile(file(), 'utf8');
    expect(text).not.toContain(TOKEN);
    expect((await stat(file())).mode & 0o777).toBe(0o600);
    const again = await started();
    expect(again.token()).toBe(TOKEN);
    expect(again.tokenFor(ISSUER)).toBe(TOKEN);
    expect(again.tokenFor('https://other.acme.example')).toBeNull();
    expect(again.keeping.value).toBe('keychain');
  });

  test('Given no keyring (basic_text), when a token is kept, then it is held in memory only: no file, and the next start holds none', async () => {
    const tokens = await started('basic_text');
    await tokens.keep({ token: TOKEN, controlPlane: ISSUER });

    expect(tokens.token()).toBe(TOKEN);
    expect(tokens.keeping.value).toBe('memory');
    expect(existsSync(file())).toBe(false);
    expect((await started('basic_text')).token()).toBeNull();
  });

  test('Given no keyring (basic_text) and the tests’ keychain, when a token is kept, then it is kept as with a keyring: the next start holds it, from a 0600 file sealed by the machine’s keychain', async () => {
    const keptWith = async (): Promise<SignInTokenService> => {
      const tokens = new SignInTokenService(
        new TestKeychain(new KeychainInMemory('basic_text')),
        new JsonFileService(),
        { dataDir } as RunnerConfig,
      );
      await tokens.onModuleInit();
      return tokens;
    };
    await (await keptWith()).keep({ token: TOKEN, controlPlane: ISSUER });

    const text = await readFile(file(), 'utf8');
    expect(text).not.toContain(TOKEN);
    // Sealed by the machine's own keychain, never by the tests' one.
    const { ciphertext } = signInFileSchema.parse(JSON.parse(text));
    expect(Buffer.from(ciphertext, CIPHERTEXT_ENCODING).toString()).toMatch(/^sealed:/);
    expect((await stat(file())).mode & 0o777).toBe(0o600);
    const again = await keptWith();
    expect(again.keeping.value).toBe('keychain');
    expect(again.tokenFor(ISSUER)).toBe(TOKEN);
  });

  test('Given a token kept, when it is forgotten, then none is held and its file is gone', async () => {
    const tokens = await started();
    const seen: boolean[] = [];
    tokens.signedIn.subscribe((signedIn) => seen.push(signedIn));
    await tokens.keep({ token: TOKEN, controlPlane: ISSUER });
    await tokens.forget();

    expect(tokens.token()).toBeNull();
    expect(existsSync(file())).toBe(false);
    expect(seen).toEqual([false, true, false]);
  });

  test('Given a file this keychain did not write, when the application starts, then it holds no token: the person signs in again', async () => {
    await mkdir(join(dataDir, 'runner'), { recursive: true });
    await writeFile(
      file(),
      JSON.stringify({
        ciphertext: Buffer.from('another key').toString('base64'),
        controlPlane: ISSUER,
      }),
    );

    expect((await started()).token()).toBeNull();
  });

  test('Given a file that names no control plane, as an earlier version wrote it, when the application starts, then it holds no token: nothing says whom it may be sent to', async () => {
    await (await started()).keep({ token: TOKEN, controlPlane: ISSUER });
    const { ciphertext } = JSON.parse(await readFile(file(), 'utf8')) as { ciphertext: string };
    await writeFile(file(), JSON.stringify({ ciphertext }));

    expect((await started()).token()).toBeNull();
  });
});

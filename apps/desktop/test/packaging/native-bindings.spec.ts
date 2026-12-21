import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';
import {
  assertBindingsOf,
  BINDING_HOMES,
  bindingOf,
  integrityOf,
  lockedOf,
  missingBindingsOf,
} from '../../scripts/native-bindings.mjs';

// The keychain module every architecture's application carries (D186): npm installs one
// architecture's, the release fetches the other's at the lockfile's integrity, and each application
// packed is checked for its own before it is signed.

const PRODUCT = 'Tillerly';
const X64 = '@napi-rs/keyring-darwin-x64';
const REPOSITORY_LOCK = join(__dirname, '..', '..', '..', '..', 'package-lock.json');

const scratches: string[] = [];

const scratch = (): string => {
  const dir = mkdtempSync(join(tmpdir(), 'tillerly-bindings-spec-'));
  scratches.push(dir);
  return dir;
};

// A macOS application as electron-builder packs it, its binding put in the homes named.
const macApplication = (binding: string, homes: readonly string[]): string => {
  const appOutDir = scratch();
  const unpacked = join(appOutDir, `${PRODUCT}.app`, 'Contents', 'Resources', 'app.asar.unpacked');
  homes.forEach((home) => {
    mkdirSync(join(unpacked, home, binding), { recursive: true });
    writeFileSync(join(unpacked, home, binding, 'keyring.node'), 'binary');
  });
  return appOutDir;
};

afterEach(() => {
  scratches.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true }));
});

describe('The keychain module of each architecture', () => {
  test('Given macOS and Linux on both architectures, when their binding is asked, then each names its own package, the gnu one on Linux', () => {
    expect(bindingOf('darwin', 'arm64')).toBe('@napi-rs/keyring-darwin-arm64');
    expect(bindingOf('darwin', 'x64')).toBe(X64);
    expect(bindingOf('linux', 'x64')).toBe('@napi-rs/keyring-linux-x64-gnu');
    expect(bindingOf('linux', 'arm64')).toBe('@napi-rs/keyring-linux-arm64-gnu');
  });

  test('Given an architecture no table row names, when its binding is asked, then it is refused, naming it', () => {
    expect(() => bindingOf('win32', 'x64')).toThrow('win32-x64');
  });

  test('Given the repository’s lockfile, when every binding of the table is looked up, then each is there with a version, an https tarball and a sha512 integrity', () => {
    const lock = JSON.parse(readFileSync(REPOSITORY_LOCK, 'utf8'));

    ['darwin-arm64', 'darwin-x64', 'linux-arm64', 'linux-x64'].forEach((target) => {
      const [platform, arch] = target.split('-');
      const locked = lockedOf(lock, bindingOf(platform, arch));

      expect(locked.version).toMatch(/^\d+\.\d+\.\d+$/);
      expect(locked.resolved).toMatch(/^https:\/\/registry\.npmjs\.org\//);
      expect(locked.integrity).toMatch(/^sha512-/);
    });
  });

  test('Given a package the lockfile does not hold, when it is looked up, then it is refused, naming it', () => {
    expect(() => lockedOf({ packages: {} }, X64)).toThrow(`${X64} is not in package-lock.json`);
  });

  test('Given some bytes, when their integrity is computed, then it is sha512 in base64, as the lockfile writes it', () => {
    expect(integrityOf(Buffer.from('abc'))).toBe(
      'sha512-3a81oZNherrMQXNJriBBMRLm+k6JqX6iCp7u5ktV05ohkpkqJ0/BqDa6PCOj/uu9RU1EI2Q86A4qmslPpUyknw==',
    );
  });

  test('Given an x64 application carrying its binding in the main process’s modules and the API’s, when it is checked, then it passes', () => {
    const appOutDir = macApplication(X64, BINDING_HOMES);

    expect(() =>
      assertBindingsOf({ platform: 'darwin', arch: 'x64', appOutDir, productName: PRODUCT }),
    ).not.toThrow();
  });

  test('Given an x64 application carrying the arm64 binding alone, as npm leaves it on an Apple silicon runner, when it is checked, then it is refused, naming the binding it lacks', () => {
    const appOutDir = macApplication('@napi-rs/keyring-darwin-arm64', BINDING_HOMES);

    expect(() =>
      assertBindingsOf({ platform: 'darwin', arch: 'x64', appOutDir, productName: PRODUCT }),
    ).toThrow(`The darwin-x64 application lacks ${X64}'s native module`);
  });

  test('Given an x64 application whose API’s modules lack the binding, when its homes are read, then that home alone is named', () => {
    const appOutDir = macApplication(X64, ['node_modules']);
    const resources = join(appOutDir, `${PRODUCT}.app`, 'Contents', 'Resources');

    expect(missingBindingsOf(resources, X64)).toEqual([
      join(resources, 'app.asar.unpacked', 'bundle/api/node_modules', X64),
    ]);
  });

  test('Given a binding’s folder with no native module in it, when its homes are read, then it counts as missing', () => {
    const resources = scratch();
    BINDING_HOMES.forEach((home) =>
      mkdirSync(join(resources, 'app.asar.unpacked', home, X64), { recursive: true }),
    );

    expect(missingBindingsOf(resources, X64)).toHaveLength(BINDING_HOMES.length);
  });
});

import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';
import { packageVersionOf } from '../../src/config/runner-config';
// The Runner's own version, which its hello says (D117): its `package.json`'s from its sources, the
// one above a folder deep in the package npm installed, and another package's passed over.

const dirs: string[] = [];

// A package.json of that name and version in a folder of its own, with a folder deep under it.
const packageAt = (name: string, version: string): string => {
  const root = mkdtempSync(join(tmpdir(), 'runner-version-'));
  dirs.push(root);
  writeFileSync(join(root, 'package.json'), JSON.stringify({ name, version }));
  const deep = join(root, 'dist', 'config');
  mkdirSync(deep, { recursive: true });
  return deep;
};

afterEach(() => {
  dirs.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true }));
});

describe("The Runner's own version, which its hello says (D117)", () => {
  test("Given the Runner run from its sources, then its version is its package.json's", () => {
    expect(packageVersionOf(__dirname)).toMatch(/^\d+\.\d+\.\d+/);
  });

  test('Given a folder deep in the package npm installed, then the version is the one above it', () => {
    expect(packageVersionOf(packageAt('@tillerly/runner', '1.4.2'))).toBe('1.4.2');
  });

  test("Given another package's package.json on the way up, then it is passed over: none of the Runner's is found", () => {
    expect(() => packageVersionOf(packageAt('some-other-package', '9.9.9'))).toThrow(
      'No package.json of @tillerly/runner',
    );
  });
});

import { describe, expect, test } from 'vitest';
import { namesOneOf, versionsLeftBy } from '../../../../scripts/version-bumps.mjs';

// A package.json whose dependencies' versions alone moved (scripts/version-bumps.mjs): the documents'
// check asks nothing of its nodes then, but of one that names a version it left. Any other change of
// the file asks, as before.

// A package.json with the dependencies given, and a script.
const manifest = (
  dependencies: Readonly<Record<string, string>>,
  devDependencies: Readonly<Record<string, string>>,
  script = 'vite build',
): string =>
  JSON.stringify({ name: '@acme/app', scripts: { build: script }, dependencies, devDependencies });

const BEFORE = manifest({ zod: '4.6.6', react: '^19.2.0' }, { vite: '8.4.3' });

describe('The versions a package.json left', () => {
  test('Given versions moved in two fields, when the change is read, then they are the ones it left, without their range', () => {
    const after = manifest({ zod: '4.6.7', react: '^19.3.0' }, { vite: '8.4.3' });

    expect(versionsLeftBy(BEFORE, after)).toEqual(['4.6.6', '19.2.0']);
    expect(
      versionsLeftBy(BEFORE, manifest({ zod: '4.6.6', react: '^19.2.0' }, { vite: '8.4.4' })),
    ).toEqual(['8.4.3']);
  });

  test.each([
    [
      'a dependency added',
      manifest({ zod: '4.6.7', react: '^19.2.0', pg: '8.23.1' }, { vite: '8.4.3' }),
    ],
    ['a dependency removed', manifest({ zod: '4.6.7' }, { vite: '8.4.3' })],
    [
      'a dependency moved to another field',
      manifest({ zod: '4.6.6' }, { vite: '8.4.3', react: '^19.2.0' }),
    ],
    [
      'a script changed beside a version',
      manifest({ zod: '4.6.7', react: '^19.2.0' }, { vite: '8.4.3' }, 'tsc'),
    ],
    [
      'a dependency taken from a repository',
      manifest({ zod: 'github:acme/zod', react: '^19.2.0' }, { vite: '8.4.3' }),
    ],
    [
      'a dependency that became another package',
      manifest({ zod: 'npm:acme-zod@4.6.7', react: '^19.2.0' }, { vite: '8.4.3' }),
    ],
  ])('Given %s, when the change is read, then it is no update of versions', (_change, after) => {
    expect(versionsLeftBy(BEFORE, after)).toBeNull();
  });

  test('Given a new package.json, when the change is read, then it is no update of versions', () => {
    expect(versionsLeftBy(null, BEFORE)).toBeNull();
  });
});

describe('A node that names a version left', () => {
  test.each(['Playwright 1.64.1 drives Chromium', 'It is at v1.64.1.', '(`playwright@1.64.1`)'])(
    'Given "%s", when 1.64.1 was left, then the node names it',
    (text) => {
      expect(namesOneOf(text, ['8.4.3', '1.64.1'])).toBe(true);
    },
  );

  test.each(['Playwright 1.64.10', '11.64.1', '2.1.64.1', '1.64.1.2', '1x64x1', 'no version'])(
    'Given "%s", when 1.64.1 was left, then the node does not name it',
    (text) => {
      expect(namesOneOf(text, ['1.64.1'])).toBe(false);
    },
  );

  test('Given no version left, when a text is read, then it names none', () => {
    expect(namesOneOf('Playwright 1.64.1', [])).toBe(false);
  });
});

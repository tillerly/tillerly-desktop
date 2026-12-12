import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';

// The package's manifest pins Radix's dialog at the version radix-ui itself takes: one copy of the
// dismissable layers, so a dialog closed never leaves the page unclickable.

// What the test reads of a package's manifest: its dependencies, by name.
interface Manifest {
  dependencies: Record<string, string>;
}

// The dialog cmdk asks for with a range (^1.1.6), and radix-ui with an exact version.
const DIALOG = '@radix-ui/react-dialog';

// The package's manifest, two folders up — by the file's own path: under jsdom, import.meta.url is
// no file's URL.
const OWN_MANIFEST = join(__dirname, '..', '..', 'package.json');

const manifestAt = (path: string): Manifest => JSON.parse(readFileSync(path, 'utf8')) as Manifest;

// The package pins Radix's dialog at radix-ui's own version: left to cmdk's range, a fresh install
// outside the lock can resolve it to a newer dialog bringing a second dismissable layer, whose
// stack leaves `body` at `pointer-events: none` after a dialog closes, and the dashboard's tests
// fail. The pin keeps one copy of the layers; it moves with radix-ui, never alone.
describe("Radix's dialog, at radix-ui's version", () => {
  test("Given the package's manifest and radix-ui's, when their dialogs are read, then they are the same version", () => {
    const own = manifestAt(OWN_MANIFEST);
    const radix = manifestAt(createRequire(OWN_MANIFEST).resolve('radix-ui/package.json'));

    expect(own.dependencies[DIALOG]).toBe(radix.dependencies[DIALOG]);
  });
});

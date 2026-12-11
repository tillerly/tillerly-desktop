import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';

// The window's preload runs in a sandbox, where nothing but electron can be required: its bundle
// takes what it imports whole, so it imports electron, the channels (which import nothing) and types
// — never a file that reaches Node: a constants file importing node:path leaves the window blank.
const SOURCES = join(__dirname, '..', '..', 'src', 'runner-app');
const valuesImported = (file: string): string[] =>
  Array.from(
    readFileSync(join(SOURCES, file), 'utf8').matchAll(/^import (?!type )[^;]*?from '([^']+)';/gms),
  ).map((match) => match[1] ?? '');

describe('the window’s preload', () => {
  test('Given the preload, when its imports are read, then it imports electron and the channels only, and the channels import nothing', () => {
    expect(valuesImported('preload.ts')).toEqual(['electron', './ipc.constants']);
    expect(valuesImported('ipc.constants.ts')).toEqual([]);
  });

  test('Given the dashboard’s preload (D180), when its imports are read, then it imports electron and the channels only, and exposes the bridge of one call under its frozen name', () => {
    expect(valuesImported('dashboard-preload.ts')).toEqual(['electron', './ipc.constants']);
    expect(readFileSync(join(SOURCES, 'ipc.constants.ts'), 'utf8')).toContain(
      "export const DESKTOP_BRIDGE = 'tillerlyDesktop';",
    );
  });
});

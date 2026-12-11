import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { z } from 'zod';
import {
  RUNNER_BIN,
  RUNNER_NODE_MIN,
  RUNNER_PACKAGE,
} from '../../src/protocol/runners/runners.constants';

// What the Runner's package holds: its bundle and nothing else, a command that runs it, the Node and
// the platforms it runs on, and of its code only the protocol for the workspace's other packages to
// import. It is never published on its own (D171, D187): Tillerly Desktop brings it.

const ROOT = join(__dirname, '..', '..');
const manifest = z
  .object({
    name: z.string(),
    private: z.boolean().optional(),
    publishConfig: z.object({ registry: z.string() }).optional(),
    bin: z.record(z.string(), z.string()),
    files: z.array(z.string()),
    engines: z.object({ node: z.string() }),
    os: z.array(z.string()),
    exports: z.record(z.string(), z.object({ types: z.string(), default: z.string() })),
  })
  .parse(JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')));

describe('The Runner package', () => {
  test('Given its manifest, when npm installs it, then `tillerly-runner` runs its bundle, the only file the package holds beside its manifest', () => {
    expect(manifest.bin).toEqual({ [RUNNER_BIN]: 'bundle/main.js' });
    expect(RUNNER_BIN).toBe('tillerly-runner');
    expect(manifest.files).toEqual(['bundle']);
  });

  test('Given its manifest, when npm publish is run on it, then npm refuses: the Runner reaches a person only inside Tillerly Desktop (D171, D187)', () => {
    expect(manifest.private).toBe(true);
    expect(manifest.publishConfig).toBeUndefined();
  });

  test('Given its entry, when it is run as a command, then it starts with a shebang for node', () => {
    const entry = readFileSync(join(ROOT, 'src', 'runner', 'main.ts'), 'utf8');

    expect(entry.split('\n')[0]).toBe('#!/usr/bin/env node');
  });

  test('Given its platforms and Node, when npm installs it elsewhere, then it refuses: macOS and Linux, and the Node that can load NestJS 12', () => {
    expect(manifest.os).toEqual(['darwin', 'linux']);
    expect(manifest.engines.node).toBe(`>=${RUNNER_NODE_MIN}`);
  });

  test("Given the protocol, when the dashboard says how to start a Runner, then the package and the Node it names are the manifest's", () => {
    expect(manifest.name).toBe(RUNNER_PACKAGE);
    expect(RUNNER_NODE_MIN).toBe('22.12');
  });

  test('Given another package of the workspace importing it, when it reaches into it, then only the protocol is exported', () => {
    expect(Object.keys(manifest.exports)).toEqual(['./protocol/*']);
  });
});

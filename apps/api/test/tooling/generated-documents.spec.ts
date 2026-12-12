import { describe, expect, test } from 'vitest';
import {
  COMMANDS_FILE,
  generatedDocuments,
  generatedOf,
  GRAPH_FILE,
  type Graph,
  type GeneratorInput,
} from '../../../../scripts/documents/generated.mjs';
import {
  cellOf,
  NO_COMMENT,
  NO_OPENING_COMMENT,
  rowOf,
  type FileRow,
} from '../../../../scripts/documents/file-rows.mjs';
import { NO_LEAD, specOf } from '../../../../scripts/documents/spec-rows.mjs';

// The generated documents (scripts/documents/, D190): a file's row read off its own comment, kind or
// name, a spec's opening comment and describes with their tests, and every node's header, Where it
// lives and Tests, the graph and the commands written stable. Each rule is tried on the forms of what
// it reads that a scanner alone would misread — JSX text, a template's text — and on the forms it
// must refuse.

const rowOfText = (path: string, text: string): FileRow => rowOf(path, () => text);
const lines = (...each: string[]): string => each.join('\n');

describe('a file’s row', () => {
  test('is the first paragraph of the comment right above the first export', () => {
    const text = lines(
      "import { x } from './x';",
      '',
      '// What the file is for, told once.',
      '// Its second line.',
      '//',
      '// Detail, not the row.',
      'export const thing = x;',
    );

    expect(rowOfText('a/thing.utils.ts', text)).toEqual({
      row: 'What the file is for, told once. Its second line.',
    });
  });

  test('reads a JSDoc block, its stars taken off', () => {
    const text = lines('/**', ' * A port of the edge.', ' */', 'export abstract class Edge {}');

    expect(rowOfText('a/edge.port.ts', text)).toEqual({ row: 'A port of the edge.' });
  });

  test('reads the comment above the decorators of an exported class', () => {
    const text = lines(
      '// What the service decides.',
      '@Injectable()',
      'export class ThingsService {}',
    );

    expect(rowOfText('a/things.service.ts', text)).toEqual({ row: 'What the service decides.' });
  });

  test('passes over a directive between the comment and the export', () => {
    const text = lines(
      '// The row.',
      '// eslint-disable-next-line max-params',
      'export function made(a: number) {}',
    );

    expect(rowOfText('a/made.ts', text)).toEqual({ row: 'The row.' });
  });

  test('is missing when a blank line parts the comment from the export', () => {
    const text = lines('// A section, not the file.', '', 'export const thing = 1;');

    expect(rowOfText('a/thing.ts', text)).toEqual({ missing: NO_COMMENT });
  });

  test('is missing when only a directive is above the export', () => {
    const text = lines('// eslint-disable-next-line', 'export const thing = 1;');

    expect(rowOfText('a/thing.ts', text)).toEqual({ missing: NO_COMMENT });
  });

  test('is not misread after JSX text holding an apostrophe', () => {
    const text = lines(
      "const Hint = () => <p>Don't // stop here</p>;",
      '// The page, told by its comment.',
      'export function Page() { return <Hint />; }',
    );

    expect(rowOfText('a/Page.tsx', text)).toEqual({ row: 'The page, told by its comment.' });
  });

  test('is not misread after a template holding a comment’s marker', () => {
    const text = lines(
      'const url = `${host}//path /* not a comment */`;',
      'export const route = url;',
    );

    expect(rowOfText('a/route.ts', text)).toEqual({ missing: NO_COMMENT });
  });

  test('is safe in a table’s cell', () => {
    expect(cellOf('one | two\n   three')).toBe('one \\| two three');
  });
});

describe('a contract file’s row', () => {
  test('is its kind and the names it exports, whatever its comments say', () => {
    const text = lines(
      '// Of the first schema only.',
      'export const aSchema = z.string();',
      'export const bSchema = z.number(), cSchema = z.boolean();',
    );

    expect(rowOfText('a/things.validators.ts', text)).toEqual({
      row: 'Schemas: `aSchema`, `bSchema`, `cSchema`.',
    });
  });

  test('names the kind of each suffix', () => {
    expect(rowOfText('a/x.errors.ts', 'export class XNotFound extends Error {}')).toEqual({
      row: 'Refusals: `XNotFound`.',
    });
    expect(rowOfText('a/x.interface.ts', 'export interface X { a: string }')).toEqual({
      row: 'Interfaces: `X`.',
    });
    expect(rowOfText('a/x.types.ts', 'export type X = string;')).toEqual({ row: 'Types: `X`.' });
    expect(rowOfText('a/x.constants.ts', 'export const X = 1;')).toEqual({
      row: 'Constants: `X`.',
    });
  });

  test('a barrel is what it re-exports', () => {
    const text = lines("export * from './a';", "export { b, c } from './b';");

    expect(rowOfText('features/x/index.ts', text)).toEqual({
      row: 'Re-exports: `* from ./a`, `b`, `c`.',
    });
  });

  test('a declaration that exports nothing is told by its opening comment', () => {
    const text = lines('// The typed keys of the bundle.', "declare module 'i18next' {}");

    expect(rowOfText('src/i18next.d.ts', text)).toEqual({ row: 'The typed keys of the bundle.' });
  });
});

describe('a file with no export', () => {
  test('is told by the comment that opens it, past a shebang', () => {
    const text = lines(
      '#!/usr/bin/env node',
      '/**',
      ' * Writes what the graph declares.',
      ' */',
      "import { x } from './x.mjs';",
    );

    expect(rowOfText('scripts/write.mjs', text)).toEqual({
      row: 'Writes what the graph declares.',
    });
  });

  test('is told by every line of an opening comment written in `//`, up to its blank line', () => {
    const text = lines(
      '// The entry: it starts the service',
      '// on its port.',
      '//',
      '// Detail.',
      "import './a';",
    );

    expect(rowOfText('src/main.ts', text)).toEqual({
      row: 'The entry: it starts the service on its port.',
    });
  });

  test('is missing with no comment opening it', () => {
    expect(rowOfText('src/main.ts', "import './a';\nstart();")).toEqual({
      missing: NO_OPENING_COMMENT,
    });
  });
});

describe('a file of another language', () => {
  test('is told by its own comment', () => {
    expect(rowOfText('db/migration.sql', '-- The one-time codes.\nCREATE TABLE x ();')).toEqual({
      row: 'The one-time codes.',
    });
    expect(rowOfText('db/schema.prisma', '// Every table.\nmodel X {}')).toEqual({
      row: 'Every table.',
    });
    expect(rowOfText('compose.yaml', '# The database.\nservices: {}')).toEqual({
      row: 'The database.',
    });
    expect(rowOfText('ui/global.css', '/* The theme. */\n:root {}')).toEqual({ row: 'The theme.' });
    expect(
      rowOfText('web/index.html', '<!doctype html>\n<!-- The entry. -->\n<html></html>'),
    ).toEqual({ row: 'The entry.' });
  });

  test('is missing when its first line is no comment', () => {
    expect(rowOfText('compose.yaml', 'services: {}\n# late')).toEqual({
      missing: NO_OPENING_COMMENT,
    });
  });

  test('that cannot hold a comment is told by its kind, unread', () => {
    const unread = (): string => {
      throw new Error('read');
    };

    expect(rowOf('web/public/icon.png', unread)).toEqual({ row: 'An image.' });
    expect(rowOf('web/tsconfig.json', unread)).toEqual({ row: 'JSON: it holds no comment.' });
    expect(rowOf('api/prompts/triage/core.md', unread)).toMatchObject({
      row: expect.stringContaining('Markdown read whole'),
    });
  });

  test('a vendored primitive is told by its name, unread', () => {
    expect(rowOf('packages/ui/src/atoms/button.tsx', () => '')).toEqual({
      row: 'shadcn/ui primitive `button`, vendored.',
    });
  });
});

describe('a spec', () => {
  test('is its opening comment and its describes, each with its tests', () => {
    const text = lines(
      "import { describe, it } from 'vitest';",
      '',
      '// What the spec proves.',
      '//',
      '// Detail.',
      '',
      'const fixture = 1;',
      "describe('the first', () => {",
      "  it('one', () => {});",
      "  describe('nested', () => { it('two', () => {}); });",
      '});',
      "describe('the second', () => {",
      "  it.each([1, 2])('row %s', () => {});",
      "  it.skip('three', () => {});",
      '});',
      "it('loose', () => {});",
    );

    expect(specOf('a/x.spec.ts', text)).toEqual({
      lead: 'What the spec proves.',
      describes: [
        { title: 'the first', tests: 2 },
        { title: 'the second', tests: 2 },
      ],
      tests: 5,
    });
  });

  test('of Playwright counts neither a skip inside a test nor a describe’s configuration', () => {
    const text = lines(
      "import { test } from './support';",
      '// A flow driven as a person would.',
      "test.describe.configure({ mode: 'serial' });",
      "test.describe('the flow', () => {",
      "  test('a step', async () => { test.skip(process.env.CI !== undefined, 'local'); });",
      '  test.beforeEach(async () => {});',
      '});',
    );

    expect(specOf('e2e/tests/flow.spec.ts', text)).toEqual({
      lead: 'A flow driven as a person would.',
      describes: [{ title: 'the flow', tests: 1 }],
      tests: 1,
    });
  });

  test('keeps its own comment apart from a fixture’s, a blank line below it', () => {
    const text = lines(
      "import { it } from 'vitest';",
      '// What the spec proves.',
      '',
      '// The fixture every test reads.',
      'const FIXTURE = 1;',
      "it('a', () => {});",
    );

    expect(specOf('a/x.spec.ts', text).lead).toBe('What the spec proves.');
  });

  test('passes over a directive that opens it, and has no lead without a comment', () => {
    const text = lines(
      '// @vitest-environment jsdom',
      "import { it } from 'vitest';",
      "it('a', () => {});",
    );

    expect(specOf('a/x.test.tsx', text)).toEqual({ lead: '', describes: [], tests: 1 });
  });
});

const NODE = (id: string, code: string[]): Graph['nodes'][number] => ({
  id,
  title: `The ${id}`,
  kind: 'feature',
  owns: `what ${id} owns | all of it`,
  path: `documents/${id}.md`,
  code,
});

const TEXTS = new Map<string, string>([
  ['src/a/b.service.ts', '// Decides b.\nexport class BService {}'],
  ['src/a/b.types.ts', 'export type B = string;'],
  ['src/a/silent.ts', 'export const silent = 1;'],
  ['test/a/b.spec.ts', "import { it } from 'vitest';\n// Proves b.\nit('works', () => {});"],
  ['test/a/bare.spec.ts', "import { it } from 'vitest';\nit('works', () => {});"],
  [
    'test/a/doors.spec.ts',
    "import { proveDoors } from './doors';\n// Proves every door.\nproveDoors();",
  ],
  ['src/c/c.module.ts', '// The c module.\nexport class CModule {}'],
]);

const input = (files: string[], sentences: Record<string, string>): GeneratorInput => ({
  graph: {
    nodes: [NODE('alpha', ['src/a/', 'test/a/']), NODE('gamma', ['src/c/', 'src/a/b.service.ts'])],
    edges: [{ from: 'alpha', to: 'gamma' }],
  },
  files,
  readText: (path) => TEXTS.get(path) ?? '',
  scripts: { dev: 'run', docs: 'check' },
  sentences,
});

describe('the generated documents', () => {
  const files = Array.from(TEXTS.keys());
  const generated = generatedDocuments(input(files, { dev: 'Starts it all.', docs: 'Checks.' }));

  test('a node’s file holds its header, a row per file and its specs', () => {
    const alpha = generated.documents.get(generatedOf('alpha')) ?? '';

    expect(alpha).toContain('> **Owns** what alpha owns \\| all of it');
    expect(alpha).toContain('> **Depends on** [gamma](../gamma.md).');
    expect(alpha).toContain('> **Depended on by** nothing.');
    expect(alpha).toContain('| [`src/a/b.service.ts`](../../src/a/b.service.ts) | Decides b. |');
    expect(alpha).toContain('| [`src/a/b.types.ts`](../../src/a/b.types.ts) | Types: `B`. |');
    expect(alpha).toContain('| [`src/a/silent.ts`](../../src/a/silent.ts) | — |');
    expect(alpha).toContain('- [`test/a/b.spec.ts`](../../test/a/b.spec.ts) — 1 test. Proves b.');
    expect(alpha).toContain('3 specs, 2 tests.');
    expect(alpha).toContain(
      '- [`test/a/doors.spec.ts`](../../test/a/doors.spec.ts) — its tests made by a helper, not counted. Proves every door.',
    );
  });

  test('a file of two nodes is in both', () => {
    expect(generated.documents.get(generatedOf('gamma'))).toContain('Decides b.');
    expect(generated.documents.get(generatedOf('gamma'))).toContain(
      '> **Depended on by** [alpha](../alpha.md).',
    );
  });

  test('what has no row is named, with why', () => {
    expect(generated.missing).toEqual([
      { path: 'src/a/silent.ts', reason: NO_COMMENT },
      { path: 'test/a/bare.spec.ts', reason: NO_LEAD },
    ]);
  });

  test('the graph holds its counts, a diagram of its edges and its table', () => {
    const graph = generated.documents.get(GRAPH_FILE) ?? '';

    expect(graph).toContain('2 nodes, 1 edge.');
    expect(graph).toContain('  alpha --> gamma');
    expect(graph).toContain('  click alpha "../alpha.md"');
    expect(graph).toContain('| [The alpha](../alpha.md) | what alpha owns \\| all of it |');
  });

  test('the commands are one row a script, and a script with no sentence, or a sentence with no script, refused', () => {
    expect(generated.documents.get(COMMANDS_FILE)).toContain('| `npm run dev` | Starts it all. |');
    expect(generatedDocuments(input(files, { dev: 'x', gone: 'y' })).commandProblems).toEqual([
      'scripts/commands.json: the script "docs" of package.json has no sentence',
      'scripts/commands.json: "gone" is no script of package.json',
    ]);
  });

  test('is written stable: the files in any order, twice, give the same text', () => {
    const again = generatedDocuments(
      input(files.slice().reverse(), { dev: 'Starts it all.', docs: 'Checks.' }),
    );

    expect(Array.from(again.documents)).toEqual(Array.from(generated.documents));
  });
});

import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, test } from 'vitest';

// The words of the agents' prompts, which the dashboard's Prompts page shows as they are: no rule of the
// lint reads Markdown.
const PROMPTS = resolve(__dirname, '..', '..', 'prompts');
const FILES = readdirSync(PROMPTS, { recursive: true, encoding: 'utf8' }).filter((file) =>
  file.endsWith('.md'),
);

describe('The words of the agents’ prompts', () => {
  test('Given the prompts’ folder, when it is listed, then it holds the resolver’s', () => {
    expect(FILES).toContain(join('resolver', 'core.md'));
  });

  test.each(FILES)('Given %s, when it is read, then it names no Runner (D205)', (file) => {
    expect(readFileSync(join(PROMPTS, file), 'utf8')).not.toMatch(/\bRunners?\b/);
  });
});

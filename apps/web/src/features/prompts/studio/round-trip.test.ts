import { CUSTOM_PROMPT_PLACEHOLDERS } from '@tillerly/contracts/custom-prompts/custom-prompts.constants';
import { describe, expect, test } from 'vitest';
import {
  moveSectionDown,
  moveSectionUp,
  outlineOf,
  type Outline,
} from '@tillerly/ui/organisms/section-outline';
import { applyChanges, openedTextOf } from '@tillerly/ui/test/editor-texts';
import { placeholderSpecOf, type KnownPlaceholders } from './placeholders';

// The Studio's regression set (spike-fixtures/): four invented prompts with
// the constructs of the Default prompts they replaced (D178), synthetic.md — what editors rewrite —
// and large.md, exactly the API's bound. fixture-constructs.test.ts holds every construct the set ever
// exercised. Read as bytes: a fixture "fixed" by an editor or a formatter breaks the set.
//
// Each fixture: the editor gives it back byte for byte, and with Windows line breaks too; its
// outline covers it end to end; each section moved down and back up gives it back. Seen failing
// with the editor's line separator removed (the six Windows cases). The fixtures are four invented
// prompts of a fictional bakery — `headings-and-lists.md`, `nested-lists.md`,
// `fences-and-tables.md`, `emoji-and-placeholders.md` — holding at least the constructs of the four
// Default prompts (D178: no real prompt in the dashboard's tree), `synthetic.md` (bare tags,
// escapes, placeholders, lists, a table, trailing whitespace, no final newline) and `large.md`
// (exactly `CUSTOM_PROMPT_MAX_LENGTH` characters), read as bytes (`import.meta.glob`, `?raw`).
const FIXTURES = import.meta.glob<string>('../spike-fixtures/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
});

const RESOLVER: KnownPlaceholders = {
  actors: ['resolver'],
  names: CUSTOM_PROMPT_PLACEHOLDERS.resolver,
};

// The sections a round trip moves: enough of large.md's to read every shape, not all of them.
const SECTIONS_MOVED = 40;

// Forty round trips, each reading the outline of a text of up to 100,000 characters twice: under 5 s
// alone, 5.6 to 6.8 s beside the prompts' other tests on a loaded machine, past vitest's
// 5 s with nothing wrong.
const ROUND_TRIPS_TIMEOUT_MS = 30_000;

// Where the text before the first heading and the top-level sections, end to end, stop.
const coveredUpTo = (outline: Outline): number =>
  outline.sections.reduce(
    (at, section) => (section.from === at ? section.to : at),
    outline.preamble?.to ?? 0,
  );

// A section moved down, then the same section moved back up: the text it started from, or not.
const downAndBackUp = (text: string, index: number): string | null => {
  const outline = outlineOf(text);
  const down = moveSectionDown(text, outline, outline.sections[index]);
  if (down === null || down.addedLineBreak) {
    return null;
  }
  const moved = applyChanges(text, down.changes);
  const movedOutline = outlineOf(moved);
  const section = movedOutline.sections.find((candidate) => candidate.from === down.startsAt);
  const up = section === undefined ? null : moveSectionUp(moved, movedOutline, section);
  return up === null ? moved : applyChanges(moved, up.changes);
};

describe.each(Object.entries(FIXTURES))('the editor on the fixture %s', (_path, text) => {
  test('Given the fixture, when the editor opens on it, then the text it holds is the fixture byte for byte', () => {
    expect(openedTextOf(text, placeholderSpecOf(RESOLVER))).toBe(text);
  });

  test('Given the fixture with Windows line breaks, when the editor opens on it, then they are kept', () => {
    const crlf = text.replaceAll('\n', '\r\n');

    expect(openedTextOf(crlf, placeholderSpecOf(RESOLVER))).toBe(crlf);
  });

  test('Given the fixture, when Blocks reads its outline, then the text before the first heading and the top-level sections cover it end to end, nothing rewritten', () => {
    const outline = outlineOf(text);

    expect(coveredUpTo(outline)).toBe(text.length);
    expect(outlineOf(text)).toEqual(outline);
  });

  test(
    'Given each section with one after it, when it is moved down and back up, then the text is the fixture byte for byte',
    () => {
      const sections = outlineOf(text).sections.slice(0, SECTIONS_MOVED);

      sections.forEach((_section, index) => {
        const back = downAndBackUp(text, index);
        expect([text, null]).toContain(back);
      });
    },
    ROUND_TRIPS_TIMEOUT_MS,
  );
});

test('Given the regression set, when it is read, then it holds the four invented prompts, synthetic.md and large.md', () => {
  expect(
    Object.keys(FIXTURES)
      .map((path) => path.split('/').at(-1))
      .sort(),
  ).toEqual([
    'emoji-and-placeholders.md',
    'fences-and-tables.md',
    'headings-and-lists.md',
    'large.md',
    'nested-lists.md',
    'synthetic.md',
  ]);
});

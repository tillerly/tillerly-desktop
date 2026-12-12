import { describe, expect, test } from 'vitest';
import {
  activeVersion,
  actorPrompts,
  INSTRUCTIONS_REVISION,
  promptSummary,
  promptView,
} from '@/mocks/fixtures/prompts';
import {
  compareOf,
  compareValueOf,
  defaultLineOf,
  draftLineOf,
  hasNoVersion,
  headerActionOf,
  offeredSidesOf,
  readingOf,
  restoreWordsOf,
  studioViewOf,
  versionPointOf,
  withCompareOf,
  withSideOf,
  firstLayoutOf,
} from './history';
import type { PromptView } from '@tillerly/contracts/custom-prompts/custom-prompts.types';

// The Version History's rules: the sides offered (no origin for a blank prompt, no active one with
// none); what `?version=` and `?compare=` open and refuse, the URL holding a text read or a
// comparison, never both; the draft's and the current Default instructions' lines; Restore's words,
// the later versions kept; the header's one primary action; the history's points; and a
// comparison's first layout by the window's width.

const CAREFUL = promptSummary('prompt-careful', 'Careful resolver', 3);
const OTHER_REVISION = 'a1b2c3d'.padEnd(64, '0');

const careful = (originRevision: string | null = INSTRUCTIONS_REVISION): PromptView =>
  promptView('resolver', CAREFUL, originRevision);

const versionAt = (prompt: PromptView, number: number) => {
  const version = prompt.versions.find((summary) => summary.number === number);
  if (version === undefined) {
    throw new Error(`No version ${number}`);
  }
  return version;
};

describe('the sides the Version History offers', () => {
  test('Given a prompt made from the default with three versions and one active, then the history offers the draft, the active version, the versions newest first, the origin and the default', () => {
    const sides = offeredSidesOf(
      careful(),
      actorPrompts('resolver', [CAREFUL], activeVersion(CAREFUL, 2)),
    );

    expect(sides).toEqual(['draft', 'active', 3, 2, 1, 'origin', 'default']);
  });

  test('Given a prompt made from scratch and none active, then it offers neither the origin nor the active version', () => {
    const sides = offeredSidesOf(careful(null), actorPrompts('resolver', [CAREFUL]));

    expect(sides).toEqual(['draft', 3, 2, 1, 'default']);
  });
});

describe('what the URL opens', () => {
  const sides = offeredSidesOf(
    careful(),
    actorPrompts('resolver', [CAREFUL], activeVersion(CAREFUL, 2)),
  );

  test('Given ?version=, then a version, the origin and the default read, and the draft, the active one, a version it lacks or a word it does not know do not', () => {
    expect(['2', 'origin', 'default'].map((value) => readingOf(value, sides))).toEqual([
      2,
      'origin',
      'default',
    ]);
    expect(
      ['draft', 'active', '7', '02x', '', null].map((value) => readingOf(value, sides)),
    ).toEqual([null, null, null, null, null, null]);
  });

  test('Given ?compare=, then two sides offered compare, and anything else does not', () => {
    expect(compareOf('2..draft', sides)).toEqual({ first: 2, second: 'draft' });
    expect(compareOf('origin..active', sides)).toEqual({ first: 'origin', second: 'active' });
    expect(
      ['2..9', '2', '2..draft..3', 'draft..', null].map((value) => compareOf(value, sides)),
    ).toEqual([null, null, null, null, null]);
    expect(compareValueOf({ first: 3, second: 'default' })).toBe('3..default');
  });

  test('Given a side chosen, then the URL keeps its mode and holds either a text read or a comparison, never both', () => {
    const params = new URLSearchParams('mode=split&compare=2..draft');

    expect(withSideOf(params, 3).toString()).toBe('mode=split&version=3');
    expect(withSideOf(new URLSearchParams('version=3'), 'draft').toString()).toBe('');
    expect(
      withCompareOf(new URLSearchParams('version=3'), { first: 1, second: 'draft' }).toString(),
    ).toBe('compare=1..draft');
    expect(studioViewOf(2, { first: 1, second: 'draft' })).toBe('compare');
    expect(studioViewOf(2, null)).toBe('reading');
    expect(studioViewOf(null, null)).toBe('draft');
  });
});

describe('the rows’ lines', () => {
  test('Given the draft against the newest version, then it says same as v3 when only the trimmed ends differ, changed since v3 otherwise, and only when it changed before v3 is read', () => {
    const newest = versionAt(careful(), 3);
    const savedAt = new Date().toISOString();

    expect(draftLineOf(savedAt, newest, 'Text.', 'Text.\n')).toBe('Changed just now · same as v3');
    expect(draftLineOf(savedAt, newest, 'Text.', 'Text, more.')).toBe(
      'Changed just now · changed since v3',
    );
    expect(draftLineOf(savedAt, newest, undefined, 'Text.')).toBe('Changed just now');
    expect(draftLineOf(savedAt, null, undefined, 'Text.')).toBe('Changed just now');
  });

  test('Given the current Default instructions, then they are unchanged, changed since the prompt started, or for a blank prompt their revision', () => {
    const part = actorPrompts('resolver', [CAREFUL]);

    expect(defaultLineOf(careful(), part)).toBe('Unchanged');
    expect(defaultLineOf(careful(OTHER_REVISION), part)).toBe('Changed since this prompt started');
    expect(defaultLineOf(careful(null), part)).toBe('revision 3f9a2c1');
  });
});

describe('Restore, asked first', () => {
  test('Given v1 of three versions, then the question names version 4 and keeps versions 2 and 3', () => {
    const prompt = careful();

    expect(restoreWordsOf(prompt, versionAt(prompt, 1))).toEqual({
      title: 'Restore version 1 as version 4?',
      description:
        'Its text becomes version 4 and your draft. Versions 2 and 3 stay as they are. Your draft’s text now is replaced: save it as a version first if you want to keep it.',
      confirmLabel: 'Restore as version 4',
    });
  });

  test('Given v2 or the newest, then the question keeps the one after it, or none', () => {
    const prompt = careful();

    expect(restoreWordsOf(prompt, versionAt(prompt, 2)).description).toContain(
      'Version 3 stays as it is.',
    );
    expect(restoreWordsOf(prompt, versionAt(prompt, 3)).description).toBe(
      'Its text becomes version 4 and your draft. Your draft’s text now is replaced: save it as a version first if you want to keep it.',
    );
    expect(restoreWordsOf(prompt, null).title).toBe('');
  });
});

describe('the header’s one primary action', () => {
  const ACTIVE_V2 = activeVersion(CAREFUL, 2);

  test('Given the draft, then the action is Save version, whatever runs', () => {
    expect(headerActionOf(careful(), ACTIVE_V2, 'draft', null)).toEqual({ kind: 'save' });
    expect(headerActionOf(careful(), null, 'draft', null)).toEqual({ kind: 'save' });
  });

  test('Given a version read that does not run, then the action is to activate that version', () => {
    const prompt = careful();

    expect(headerActionOf(prompt, ACTIVE_V2, 'reading', 3)).toEqual({
      kind: 'activate',
      version: versionAt(prompt, 3),
    });
  });

  test('Given the version that runs, the Default instructions or a comparison, then there is no action: nothing to activate again', () => {
    const none = { kind: 'none' };

    expect(headerActionOf(careful(), ACTIVE_V2, 'reading', 2)).toEqual(none);
    expect(headerActionOf(careful(), ACTIVE_V2, 'reading', 'default')).toEqual(none);
    expect(headerActionOf(careful(), ACTIVE_V2, 'compare', null)).toEqual(none);
  });

  test('Given an archived prompt, then there is no action, on its draft or on a version', () => {
    const archived = promptView('resolver', CAREFUL, null, true);

    expect(headerActionOf(archived, null, 'draft', null)).toEqual({ kind: 'none' });
    expect(headerActionOf(archived, null, 'reading', 3)).toEqual({ kind: 'none' });
  });
});

describe('the history’s line', () => {
  test('Given the versions, then the one that runs has the active point and the others a version’s', () => {
    const prompt = careful();
    const active = activeVersion(CAREFUL, 2);

    expect(versionPointOf(versionAt(prompt, 2), active)).toBe('active');
    expect(versionPointOf(versionAt(prompt, 3), active)).toBe('version');
    expect(versionPointOf(versionAt(prompt, 2), null)).toBe('version');
  });

  test('Given a prompt never saved as a version, then the history has none yet', () => {
    const fresh = promptView('resolver', promptSummary('prompt-new', 'New prompt', 0));

    expect(hasNoVersion(fresh)).toBe(true);
    expect(hasNoVersion(careful())).toBe(false);
  });
});

describe('a comparison’s first layout', () => {
  test('Given a wide window, then the two texts side by side; a narrow one, one column, each side too narrow to read beside the other', () => {
    expect(firstLayoutOf(true)).toBe('sideBySide');
    expect(firstLayoutOf(false)).toBe('unified');
  });
});

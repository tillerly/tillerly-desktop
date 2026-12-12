import { describe, expect, test } from 'vitest';
import { CLAUDE_GUIDANCE } from '@/mocks/fixtures/harness';
import { cardStateOf, choiceNoteOf, HARNESS_CHOOSABLE, selectedHarnessOf } from './harness-card';
import type {
  HarnessConfigurationView,
  HarnessView,
} from '@tillerly/contracts/harnesses/harnesses.types';

// A harness as a choice of the Harness row: the one in use, even when no longer available, one that
// can be chosen, one coming soon; the note the one in use says — never checked, its CLI not found,
// found on a machine or by a check that names none —; and which harness is in use, if any.

// A configuration its Runner never checked.
const NOT_CHECKED: HarnessConfigurationView = {
  binaryPath: null,
  resolvedBinaryPath: null,
  authMode: 'account',
  defaultModelId: null,
  status: 'unknown',
  statusMessage: null,
  version: null,
  checkedAt: null,
  checkedOn: null,
  answer: 'none',
};

// A configuration its Runner checked, its CLI found at a path or not, on a machine or none named.
const checked = (
  resolvedBinaryPath: string | null,
  checkedOn: string | null,
): HarnessConfigurationView => ({
  binaryPath: null,
  resolvedBinaryPath,
  authMode: 'account',
  defaultModelId: null,
  status: 'ok',
  statusMessage: null,
  version: '2.1.4',
  checkedAt: '2026-11-15T09:00:00.000Z',
  checkedOn,
  answer: 'none',
});

const harness = (
  id: string,
  { selected, available }: Pick<HarnessView, 'selected' | 'available'>,
  configuration: HarnessConfigurationView = NOT_CHECKED,
): HarnessView => ({
  id,
  key: id,
  name: id,
  description: '',
  available,
  selected,
  configuration,
  models: [],
  credential: null,
  guidance: CLAUDE_GUIDANCE,
});

describe('cardStateOf', () => {
  test('Given the harness the sessions run on, when its choice is drawn, then it is in use, even when it is no longer available', () => {
    expect([
      cardStateOf({ selected: true, available: true }),
      cardStateOf({ selected: true, available: false }),
    ]).toEqual(['selected', 'selected']);
  });

  test('Given an available harness not in use, when its choice is drawn, then it can be chosen; one the service cannot run is coming soon and cannot', () => {
    expect(cardStateOf({ selected: false, available: true })).toBe('available');
    expect(cardStateOf({ selected: false, available: false })).toBe('comingSoon');
    expect(HARNESS_CHOOSABLE).toEqual({ selected: true, available: true, comingSoon: false });
  });
});

describe('choiceNoteOf', () => {
  const IN_USE = { selected: true, available: true };

  test.each([
    ['never checked', NOT_CHECKED, { key: 'choice.notChecked', machine: '' }],
    ['its CLI not found', checked(null, 'MacBook'), { key: 'choice.notFound', machine: 'MacBook' }],
    [
      'found on a machine',
      checked('/usr/bin/claude', 'MacBook'),
      { key: 'choice.foundOn', machine: 'MacBook' },
    ],
    [
      'found by a check that names none',
      checked('/usr/bin/claude', null),
      { key: 'choice.found', machine: '' },
    ],
  ])(
    'Given the harness in use %s, when its choice is drawn, then it says so',
    (_, configuration, note) => {
      expect(choiceNoteOf(harness('claude', IN_USE, configuration))).toEqual(note);
    },
  );

  test('Given a harness that can be chosen, when its choice is drawn, then it says nothing; one not built yet is coming soon', () => {
    expect(choiceNoteOf(harness('other', { selected: false, available: true }))).toBeNull();
    expect(choiceNoteOf(harness('codex', { selected: false, available: false }))?.key).toBe(
      'choice.comingSoon',
    );
  });
});

describe('selectedHarnessOf', () => {
  test('Given the harnesses, when the page looks for the one in use, then it is the selected one', () => {
    const claude = harness('claude', { selected: true, available: true });
    expect(
      selectedHarnessOf([harness('codex', { selected: false, available: false }), claude]),
    ).toBe(claude);
  });

  test('Given no harness selected, when the page looks for the one in use, then there is none', () => {
    expect(
      selectedHarnessOf([harness('claude', { selected: false, available: true })]),
    ).toBeUndefined();
  });
});

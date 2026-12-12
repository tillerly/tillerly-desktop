import { describe, expect, test } from 'vitest';
import { ApiError } from '@/lib/http/client';
import { pairingRequestView, runnerView } from '@/mocks/fixtures/runner';
import {
  askingStateOf,
  cadenceOf,
  isWholeCode,
  pairAnotherOpensAt,
  PAIRABLE,
  pairBodyOf,
  presenceOf,
  runnerNoticeOf,
} from './pairing';

// The rules of pairing on Settings › Runner: a Runner's presence (Connecting for one never seen)
// and how often the page reads it; what the page warns of under it (D117); the Runner asking with
// the code typed and when it may be paired (D77); where Pair another machine opens; and whether
// Pair this Runner replaces a Runner.

describe("A Runner's presence, and how often the page reads it", () => {
  // The API's state, said as it is: a Runner never seen that the API already calls offline — its
  // window of connecting passed — is offline here too, never derived from lastSeenAt again.
  test.each([
    ['connected', { online: true, state: 'online' }, 'online'],
    [
      'paired and never seen',
      { online: false, state: 'connecting', lastSeenAt: null },
      'connecting',
    ],
    [
      'never seen, its window passed',
      { online: false, state: 'offline', lastSeenAt: null },
      'offline',
    ],
    ['seen, and gone', { online: false, state: 'offline' }, 'offline'],
  ] as const)(
    'Given a Runner %s, when its presence is read, then it is %s',
    (_, facts, presence) => {
      expect(presenceOf(runnerView(facts))).toBe(presence);
      expect(cadenceOf(runnerView(facts))).toBe(presence);
    },
  );

  test('Given no Runner, when the pace is read, then it is none', () => {
    expect(cadenceOf(null)).toBe('none');
  });
});

describe('What the page warns of under the Runner (D117)', () => {
  test.each([
    ['online', { online: true }, null],
    ['connecting', { online: false, state: 'connecting', lastSeenAt: null }, null],
    ['offline', { online: false, state: 'offline' }, 'offline'],
    [
      'refused for its wire, and offline',
      { online: false, state: 'offline', outdated: true },
      'outdated',
    ],
  ] as const)('Given a Runner %s, then the notice is %s', (_, facts, notice) => {
    expect(runnerNoticeOf(runnerView(facts))).toBe(notice);
  });
});

describe('The Runner asking with the code typed (D77)', () => {
  const NONE = { data: undefined, error: null };

  test.each([
    ['K7QM-3XWD', true],
    [' k7qm 3xwd ', true],
    ['K7QM3XWD', true],
    ['K7QM-3XW', false],
    ['K7QM-3XWDA', false],
  ])('Given %j, when whether it is whole is read, then it is %s', (code, whole) => {
    expect(isWholeCode(code)).toBe(whole);
  });

  test.each([
    ['a code not whole', { code: 'K7QM', ...NONE }, 'incomplete'],
    ['a whole code being read', { code: 'K7QM-3XWD', ...NONE }, 'reading'],
    ['a Runner found', { code: 'K7QM-3XWD', data: pairingRequestView(), error: null }, 'found'],
    [
      'the code refused',
      {
        code: 'K7QM-3XWD',
        data: undefined,
        error: new ApiError(404, 'PAIRING_CODE_REFUSED', 'This code is unknown or expired'),
      },
      'notAsking',
    ],
    [
      'a Runner found, then the code refused when read again',
      {
        code: 'K7QM-3XWD',
        data: pairingRequestView(),
        error: new ApiError(404, 'PAIRING_CODE_REFUSED', 'This code is unknown or expired'),
      },
      'notAsking',
    ],
    [
      'the API failing',
      { code: 'K7QM-3XWD', data: undefined, error: new ApiError(500, 'INTERNAL', 'locked') },
      'failed',
    ],
  ] as const)('Given %s, when the page reads it, then it is %s', (_, facts, state) => {
    expect(askingStateOf(facts)).toBe(state);
  });

  test('Given each state, when Pair this Runner is offered, then only a Runner found can be paired', () => {
    expect(PAIRABLE).toEqual({
      incomplete: false,
      reading: false,
      found: true,
      notAsking: false,
      failed: false,
    });
  });
});

describe('Pair another machine under the detail pane', () => {
  test('Given what the pane shows, when the way to pair another machine is laid out, then it opens at once with no worktree chosen or with the link of another Runner, and is a row under a worktree chosen', () => {
    expect(pairAnotherOpensAt(false, '')).toBe(true);
    expect(pairAnotherOpensAt(true, 'ABCD-1234')).toBe(true);
    expect(pairAnotherOpensAt(true, '')).toBe(false);
  });
});

describe('What Pair this Runner sends', () => {
  test('Given no Runner paired, when a code is paired, then it replaces nothing; given one paired, whose revocation was confirmed, then it replaces it', () => {
    expect(pairBodyOf('K7QM3XWD', null)).toEqual({ code: 'K7QM3XWD', replace: false });
    expect(pairBodyOf('K7QM3XWD', runnerView())).toEqual({ code: 'K7QM3XWD', replace: true });
  });
});

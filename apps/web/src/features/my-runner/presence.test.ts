import { describe, expect, test } from 'vitest';
import { runnerView } from '@/mocks/fixtures/runner';
import { cadenceOf, presenceOf } from './presence';

// The presence of the member's Runner (Connecting for one never seen) and the pace it is read at.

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

import { describe, expect, test } from 'vitest';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { AppWordsUtils } from '../../src/runner-app/utils/app-words.utils';
import { ConfirmationUtils } from '../../src/runner-app/utils/confirmation.utils';

// What the Runner app asks before an action, in the approved words: Stop naming the sessions
// running and the queued ones that wait, Restart to update saying it stops them, and Pair again…
// asked even with no session, since it forgets the pairing.
//
// What is asked before an action.
const confirmations = new ConfirmationUtils(
  new AppWordsUtils(new OptionalUtils()),
  new OptionalUtils(),
);
const SESSIONS = [
  { runId: 'run-1', tickets: ['ACME-143'], tenant: null },
  { runId: 'run-2', tickets: ['ACME-150'], tenant: null },
];

describe('the questions before an action', () => {
  test('Given two sessions running, when the Runner is stopped, then the question names them, and says the queued ones wait', () => {
    expect(confirmations.questionOf('stop', SESSIONS)).toEqual({
      title: 'Stop the Runner?',
      detail: '2 sessions (ACME-143, ACME-150) will fail. Queued ones wait.',
      confirm: 'Stop',
      cancel: 'Cancel',
    });
  });

  test('Given Restart to update while sessions run, when it is asked, then it says in the approved words that updating stops them, Wait to cancel', () => {
    expect(confirmations.questionOf('update', SESSIONS)).toEqual({
      title: '2 sessions are running. Updating stops them.',
      detail: '',
      confirm: 'Update anyway',
      cancel: 'Wait',
    });
    expect(
      confirmations.questionOf('update', [{ runId: 'run-3', tickets: [], tenant: null }])?.title,
    ).toBe('1 session is running. Updating stops it.');
  });

  test.each(['stop', 'restart', 'update', 'save'] as const)(
    'Given no session running, when %s is asked for, then nothing is asked',
    (action) => {
      expect(confirmations.questionOf(action, [])).toBeNull();
    },
  );

  test('Given no session running, when the machine is paired again, then it is asked anyway: it forgets the pairing', () => {
    expect(confirmations.questionOf('pair_again', [])).toMatchObject({
      title: 'Pair this machine again?',
      confirm: 'Pair again',
    });
  });
});

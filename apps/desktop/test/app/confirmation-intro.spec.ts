import { describe, expect, test } from 'vitest';
import { confirmationAskedSchema } from '@tillerly/runner/protocol/control/control.validators';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { CONFIRMATION_INTRO } from '../../src/app/i18n/i18n.constants';
import { AppWordsUtils } from '../../src/app/utils/app-words.utils';
import { ASKED } from './app-fixtures';

// The opening sentence of a Machine confirmation's window (D160), by why the job's lines are asked: the
// Policy's words only for a Policy's lines; a command a Permission request allowed said as such.
const words = new AppWordsUtils(new OptionalUtils());

describe('CONFIRMATION_INTRO', () => {
  test.each([
    [
      'policy',
      'Your Policy lets these out of the sandbox. This machine has not confirmed them yet.',
    ],
    [
      'permission_request',
      'You allowed this in a Permission request of the session. This machine has not confirmed it yet.',
    ],
  ] as const)(
    'Given a job asked for its %s, then the window opens with its own sentence',
    (reason, said) => {
      expect(words.t(CONFIRMATION_INTRO[reason])).toBe(said);
    },
  );

  test('Given a job of a Runner that does not say why, then the window says the Policy’s sentence', () => {
    // The job as a Runner of an earlier version says it: no reason.
    const asked = confirmationAskedSchema.parse({
      id: ASKED.id,
      runId: ASKED.runId,
      tickets: ASKED.tickets,
      lines: ASKED.lines,
      askedAt: ASKED.askedAt,
    });

    expect(words.t(CONFIRMATION_INTRO[asked.reason])).toContain('Your Policy lets these out');
  });
});

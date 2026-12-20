import { describe, expect, test } from 'vitest';
import { confirmationAskedSchema } from '../../src/protocol/control/control.validators';

// A job waiting for its machine's confirmation as the control socket says it (D160): why its lines are
// asked, a Policy's when a Runner of an earlier version does not say it.

const ASKED = {
  id: 'asked-1',
  runId: 'run-7',
  tickets: ['ACME-143'],
  lines: [{ variable: null, command: 'kubectl get pods' }],
  askedAt: '2026-11-21T10:00:00.000Z',
};

describe('confirmationAskedSchema', () => {
  test('Given a job asked by a Runner that does not say why, when it is read, then its lines are a Policy’s', () => {
    expect(confirmationAskedSchema.parse(ASKED).reason).toBe('policy');
  });

  test.each(['policy', 'permission_request'] as const)(
    'Given a job asked as %s, when it is read, then it keeps its reason',
    (reason) => {
      expect(
        confirmationAskedSchema.parse({
          id: ASKED.id,
          runId: ASKED.runId,
          tickets: ASKED.tickets,
          lines: ASKED.lines,
          askedAt: ASKED.askedAt,
          reason,
        }).reason,
      ).toBe(reason);
    },
  );

  test('Given a reason the Runner has no word for, when it is read, then the job is refused', () => {
    expect(
      confirmationAskedSchema.safeParse({
        id: ASKED.id,
        runId: ASKED.runId,
        tickets: ASKED.tickets,
        lines: ASKED.lines,
        askedAt: ASKED.askedAt,
        reason: 'control_plane',
      }).success,
    ).toBe(false);
  });
});

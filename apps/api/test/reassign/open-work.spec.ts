import { describe, expect, test } from 'vitest';
import { OpenWorkUtils } from '../../src/reassign/utils/open-work.utils';
import { planOf, planTicket } from '../plans/plan-fixtures';
import { builderTicket, deliveryTicket, humanAction, openWork, workRun } from './reassign-fixtures';

// OpenWorkUtils (D59): a plan's keys are its published tickets'; its queued sessions are what
// moves, and one running refuses the Reassign.

const work = new OpenWorkUtils();

describe('OpenWorkUtils', () => {
  test("Given a plan, when its keys are read, then they are its published tickets' keys", () => {
    const plan = planOf({
      tickets: [
        planTicket({ ticketKey: 'PAY-1' }),
        planTicket({ id: 'ticket-2', ticketKey: null }),
      ],
    });

    expect(work.keysOf(plan)).toEqual(['PAY-1']);
  });

  test('Given its open work, when it is counted, then the queued sessions are what moves, and one running refuses the Reassign', () => {
    const queuedOnly = openWork({
      builderTickets: [builderTicket()],
      deliveryTickets: [deliveryTicket()],
      humanActions: [humanAction(), humanAction({ id: 'action-2' })],
      runs: [workRun(), workRun({ id: 'run-2' })],
    });
    const oneRunning = openWork({ runs: [workRun(), workRun({ id: 'run-2', status: 'running' })] });

    expect(work.movesOf(queuedOnly)).toEqual({
      builderTickets: 1,
      deliveryTickets: 1,
      humanActions: 2,
      queuedSessions: 2,
    });
    expect(work.running(queuedOnly)).toBe(false);
    expect(work.movesOf(oneRunning).queuedSessions).toBe(1);
    expect(work.running(oneRunning)).toBe(true);
  });
});

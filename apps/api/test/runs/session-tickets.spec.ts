import { describe, expect, test } from 'vitest';
import { SessionTicketsUtils } from '../../src/runs/planning/utils/session-tickets.utils';
import type { TargetTicket } from '../../src/runs/runs.types';
import type { TicketTracker } from '../../src/connectors/trackers/ticket-tracker.port';
import { deliveryTicket } from '../reassign/reassign-fixtures';
import { TicketBranchUtils } from '../../src/work/tickets/utils/ticket-branch.utils';

// `SessionTicketsUtils.of`, the tickets a resolver session may open and push (D86, D136): its
// slot's open tickets with a branch, never another slot's nor one with none; the ticket it is
// started for on a new branch, on the branch chosen at Start, or on its tracker's segment of the
// key; a resumed ticket's recorded branch; one its slot holds carried once; none whose key makes no
// branch git takes, none on the project's base branch.
const tickets = new SessionTicketsUtils(new TicketBranchUtils());

// A planned story a session is started for, on a new branch unless one was chosen at Start.
const plannedOn = (key: string, branch: string | null): TargetTicket => ({
  source: 'plan',
  key,
  position: 1,
  type: 'story',
  planTitle: 'Checkout retries',
  branch,
});
const planned = plannedOn('PAY-9', null);

describe('SessionTicketsUtils.of: the tickets a resolver session may open and push (D86, D136)', () => {
  test("Given the open tickets of its member on its project, when its tickets are read, then they are its slot's with a branch, never another slot's nor one with none", () => {
    expect(
      tickets.of({
        slot: 2,
        open: [
          deliveryTicket({ key: 'PAY-1', slot: 2, branch: 'feat/PAY-1' }),
          deliveryTicket({ key: 'PAY-2', slot: 1, branch: 'fix/PAY-2' }),
          deliveryTicket({ key: 'PAY-3', slot: 2, branch: null }),
        ],
        target: null,
        tracker: null,
        baseBranch: 'develop',
      }),
    ).toStrictEqual([{ key: 'PAY-1', branch: 'feat/PAY-1' }]);
  });

  test('Given the story it is started for, when its tickets are read, then it is one of them, on a new branch: feat/ and its key', () => {
    expect(
      tickets.of({ slot: 1, open: [], target: planned, tracker: null, baseBranch: 'develop' }),
    ).toStrictEqual([{ key: 'PAY-9', branch: 'feat/PAY-9' }]);
  });

  test('Given the ticket it is started for on an existing branch chosen at Start, when its tickets are read, then its branch is that one, whatever its name (D136)', () => {
    expect(
      tickets.of({
        slot: 1,
        open: [],
        target: plannedOn('PAY-9', 'PAY-9-spike'),
        tracker: null,
        baseBranch: 'develop',
      }),
    ).toStrictEqual([{ key: 'PAY-9', branch: 'PAY-9-spike' }]);
  });

  test('Given a tracker that makes a segment of its keys, when the tickets of the ticket it is started for are read, then its branch is its prefix and the segment the tracker makes of its key', () => {
    const segments: string[] = [];
    const tracker = {
      branchSegmentOf: (key: string) => {
        segments.push(key);
        return 'pay-9-from-the-tracker';
      },
    } as unknown as TicketTracker;

    expect(
      tickets.of({ slot: 1, open: [], target: planned, tracker, baseBranch: 'develop' }),
    ).toStrictEqual([{ key: 'PAY-9', branch: 'feat/pay-9-from-the-tracker' }]);
    expect(segments).toEqual(['PAY-9']);
  });

  test('Given a ticket it resumes, when its tickets are read, then its branch is the one it recorded', () => {
    expect(
      tickets.of({
        slot: 1,
        open: [],
        target: {
          source: 'resume',
          key: 'PAY-4',
          status: 'needs_human',
          branch: 'fix/PAY-4-amounts',
          type: 'bug',
        },
        tracker: null,
        baseBranch: 'develop',
      }),
    ).toStrictEqual([{ key: 'PAY-4', branch: 'fix/PAY-4-amounts' }]);
  });

  test('Given the ticket it is started for among those its slot holds, when its tickets are read, then it is there once, with the branch held', () => {
    expect(
      tickets.of({
        slot: 1,
        open: [deliveryTicket({ key: 'PAY-9', slot: 1, branch: 'fix/PAY-9' })],
        target: planned,
        tracker: null,
        baseBranch: 'develop',
      }),
    ).toStrictEqual([{ key: 'PAY-9', branch: 'fix/PAY-9' }]);
  });

  test('Given a ticket whose key makes no branch git takes, when its tickets are read, then it is none of them: the job never carries it', () => {
    expect(
      tickets.of({
        slot: 1,
        open: [],
        target: plannedOn('acme/pay#9', null),
        tracker: null,
        baseBranch: 'develop',
      }),
    ).toStrictEqual([]);
  });

  test("Given a ticket on its project's base branch, when its tickets are read, then it is none of them: the Runner would refuse the job, and never pushes there (D136)", () => {
    expect(
      tickets.of({
        slot: 1,
        open: [deliveryTicket({ key: 'PAY-1', slot: 1, branch: 'develop' })],
        target: plannedOn('PAY-9', 'develop'),
        tracker: null,
        baseBranch: 'develop',
      }),
    ).toStrictEqual([]);
  });
  test('Given the ticket it is started for on a branch chosen at Start, and a base branch unknown, when its tickets are read, then it is none of them: no branch could be told apart from the base (D136)', () => {
    expect(
      tickets.of({
        slot: 1,
        open: [],
        target: plannedOn('PAY-9', 'main'),
        tracker: null,
        baseBranch: null,
      }),
    ).toStrictEqual([]);
    expect(
      tickets.of({ slot: 1, open: [], target: planned, tracker: null, baseBranch: null }),
    ).toStrictEqual([{ key: 'PAY-9', branch: 'feat/PAY-9' }]);
  });
});

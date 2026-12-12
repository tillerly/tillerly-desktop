import { describe, expect, test } from 'vitest';
import type { ProjectRecord } from '../../src/projects/projects.interface';
import type { PlannableFollowUpTicket, PlannableRun } from '../../src/runs/runs.interface';
import { BlockedUtils } from '../../src/runs/planning/utils/blocked.utils';
import { ProjectTargetRulesUtils } from '../../src/runs/planning/utils/project-target-rules.utils';
import type { TicketStatus } from '../../src/work/work.types';
import { OWNER } from '../tenancy/owner-fixtures';

// The rule table of a project session (`ProjectTargetRulesUtils`): a follow-up of a ticket merged
// or declined dropped; the connectors a triage and a resolver wait for, named as on Settings; a
// resolver waiting for a base branch; a run on another member's project or on no code host dropped
// (D48); a session on a resolver its member's number turned off waiting, not cancelled (D58, D72),
// unless its ticket was merged meanwhile.
const rules = new ProjectTargetRulesUtils(new BlockedUtils());

const sessionOn = (followUpTicket: Partial<PlannableFollowUpTicket> | null) => ({
  run: {
    actor: { type: 'resolver' },
    slot: 1,
    planTicketId: null,
    planTicket: null,
    followUpTicket: followUpTicket && { key: 'PAY-1', status: 'pr_open', ...followUpTicket },
  } as unknown as PlannableRun,
  project: { name: 'checkout', present: true, enabled: true } as ProjectRecord,
  instances: 1,
});

describe('ProjectTargetRulesUtils.ticketBlockerOf: a follow-up of a closed ticket', () => {
  test('Given a review queued before its ticket was merged or declined, when it is prepared, then it is dropped', () => {
    for (const status of ['merged', 'declined'] satisfies TicketStatus[]) {
      expect(rules.ticketBlockerOf(sessionOn({ status }))).toEqual({
        ok: false,
        reason: `PAY-1 was ${status} meanwhile: nothing left to follow up`,
        code: 'other',
        cancel: true,
      });
    }
  });

  test('Given a follow-up of a ticket still open, when it is prepared, then nothing blocks it', () => {
    for (const status of ['pr_open', 'needs_human', 'in_progress'] satisfies TicketStatus[]) {
      expect(rules.ticketBlockerOf(sessionOn({ status }))).toBeNull();
    }
  });

  test('Given a session that follows up no ticket, when it is prepared, then nothing blocks it', () => {
    expect(rules.ticketBlockerOf(sessionOn(null))).toBeNull();
  });
});

const sessionOfActor = (type: 'triage' | 'resolver', project: Partial<ProjectRecord>) => ({
  run: { actor: { type }, slot: 1, owner: OWNER } as unknown as PlannableRun,
  project: {
    memberId: OWNER.memberId,
    name: 'checkout',
    present: true,
    enabled: true,
    codeHostRepo: 'acme/checkout',
    baseBranch: 'develop',
    connectors: { tickets: null, documentation: null, logs: null },
    ...project,
  } as ProjectRecord,
  instances: 1,
});

const CONNECTED = { connectorId: 'c', connectorKey: 'k' } as ProjectRecord['connectors']['logs'];

describe('ProjectTargetRulesUtils.blockerOf: the connectors and the branch a session needs', () => {
  test('Given a triage on a project with neither Logs nor Tickets, when it is prepared, then it waits for both, named as on Settings', () => {
    expect(rules.blockerOf(sessionOfActor('triage', {}))).toEqual({
      ok: false,
      reason:
        'checkout has no Logs and Tickets connector: choose it on Settings › Projects, or cancel this run',
      code: 'other',
      cancel: false,
    });
  });

  test('Given a resolver on a project with no Tickets, when it is prepared, then it waits for it; Logs do not matter to it', () => {
    expect(rules.blockerOf(sessionOfActor('resolver', {}))).toEqual({
      ok: false,
      reason:
        'checkout has no Tickets connector: choose it on Settings › Projects, or cancel this run',
      code: 'other',
      cancel: false,
    });
  });

  test('Given a resolver on a project whose base branch git never named, when it is prepared, then it waits for one', () => {
    const blocker = rules.blockerOf(
      sessionOfActor('resolver', {
        baseBranch: null,
        connectors: { tickets: CONNECTED as never, documentation: null, logs: null },
      }),
    );

    expect(blocker?.reason).toMatch(/^checkout has no base branch/);
  });

  test('Given a triage with its Logs and Tickets, when it is prepared, then nothing blocks it, with or without a base branch', () => {
    expect(
      rules.blockerOf(
        sessionOfActor('triage', {
          baseBranch: null,
          connectors: { tickets: CONNECTED as never, documentation: null, logs: CONNECTED },
        }),
      ),
    ).toBeNull();
  });

  test("Given a run left on another member's project, when it is prepared, then it is dropped: a member's runs work on their own projects (D48)", () => {
    expect(rules.blockerOf(sessionOfActor('triage', { memberId: 'member-2' }))).toEqual({
      ok: false,
      reason: "checkout is another member's project: their runs work on it",
      code: 'other',
      cancel: true,
    });
  });

  test('Given a run on a project on no code host, when it is prepared, then it is dropped, whatever its actor: no agent works on it', () => {
    for (const type of ['triage', 'resolver'] as const) {
      expect(rules.blockerOf(sessionOfActor(type, { codeHostRepo: null }))).toEqual({
        ok: false,
        reason: 'checkout is on no code host: no agent works on it',
        code: 'other',
        cancel: true,
      });
    }
  });
});

describe("ProjectTargetRulesUtils.ticketBlockerOf: a resolver its owner's number turned off (D58, D72)", () => {
  const onSlot = (slot: number, instances: number) => {
    const facts = sessionOfActor('resolver', {
      connectors: {
        tickets: {
          ...CONNECTED,
          projectKey: 'PAY',
          label: null,
        } as ProjectRecord['connectors']['tickets'],
        documentation: null,
        logs: null,
      },
    });
    return { ...facts, run: { ...facts.run, slot, ownerName: 'Dora' }, instances };
  };

  test("Given a session on resolver 3 of a member who runs 2, when it is prepared, then it waits, naming the member's resolver and where to raise it, and is not cancelled", () => {
    expect(rules.ticketBlockerOf(onSlot(3, 2))).toEqual({
      ok: false,
      reason: 'Resolver 3 of Dora is off: raise the resolvers on Settings › Harness',
      code: 'other',
      cancel: false,
    });
  });

  test('Given a session on resolver 2 of a member who runs 2, when it is prepared, then nothing blocks it', () => {
    expect(rules.ticketBlockerOf(onSlot(2, 2))).toBeNull();
  });

  test('Given a review on resolver 3 of a member who runs 2, its ticket merged meanwhile, when it is prepared, then it is dropped, not left waiting for the resolver', () => {
    const facts = onSlot(3, 2);
    const followUpTicket = { key: 'PAY-1', status: 'merged' } as PlannableFollowUpTicket;

    expect(rules.ticketBlockerOf({ ...facts, run: { ...facts.run, followUpTicket } })).toEqual({
      ok: false,
      reason: 'PAY-1 was merged meanwhile: nothing left to follow up',
      code: 'other',
      cancel: true,
    });
  });
});

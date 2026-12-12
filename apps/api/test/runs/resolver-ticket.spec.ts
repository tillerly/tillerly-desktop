import { describe, expect, test } from 'vitest';
import type { PlanTicketType } from '../../src/plans/plans.types';
import { ResolverTicketUtils } from '../../src/runs/planning/utils/resolver-ticket.utils';
import type { PlannableFollowUpTicket, PlannableRun } from '../../src/runs/runs.interface';

// `ResolverTicketUtils`, what a resolver session is for, the first source that applies: a planned
// ticket wins, whatever the session follows up; a follow-up is a review, a fix of the build or a
// resumption of the kind it was planned as; neither is none, and asks no kind.
const utils = new ResolverTicketUtils();

const FOLLOW_UP: PlannableFollowUpTicket = {
  id: 'ticket-1',
  key: 'ACME-12',
  projectId: 'project-1',
  status: 'pr_open',
  branch: 'fix/ACME-12',
  pullRequestId: 41,
  headBuild: 'passed',
  failedBuilds: [],
  trackerSince: null,
};

const runOf = (change: Partial<PlannableRun>): PlannableRun =>
  ({ planTicket: null, followUpTicket: null, ...change }) as PlannableRun;

// The kind a held ticket was planned as, and the keys it was asked for.
const plannedAs = (type: PlanTicketType) => {
  const asked: string[] = [];
  return {
    asked,
    plannedTypeOf: (key: string) => {
      asked.push(key);
      return Promise.resolve(type);
    },
  };
};

describe('ResolverTicketUtils: what a resolver session is for, the first source that applies', () => {
  test('Given a planned ticket with its key, when the ticket is read, then the session implements it, whatever it follows up', async () => {
    const run = runOf({
      planTicket: {
        planId: 'plan-1',
        ticketKey: 'ACME-3',
        position: 2,
        type: 'story',
        title: 'Retry',
        planTitle: 'Checkout retries',
        branch: null,
      },
      followUpTicket: FOLLOW_UP,
    });

    expect(await utils.of({ run, ...plannedAs('bug') })).toEqual({
      source: 'plan',
      key: 'ACME-3',
      position: 2,
      type: 'story',
      planTitle: 'Checkout retries',
      branch: null,
    });
  });

  test('Given a followed-up ticket, when its status and head build are read, then it is a review, a fix of the build — waiting for a human too — or a resumption of the kind it was planned as', async () => {
    const red = { ...FOLLOW_UP, headBuild: 'failed' as const, failedBuilds: [] };
    const waiting = { ...FOLLOW_UP, status: 'needs_human' as const };
    const waitingRed = { ...red, status: 'needs_human' as const };
    const story = plannedAs('story');

    expect(
      await utils.of({ run: runOf({ followUpTicket: FOLLOW_UP }), ...plannedAs('bug') }),
    ).toMatchObject({ source: 'review', key: 'ACME-12', pullRequestId: 41 });
    expect(
      await utils.of({ run: runOf({ followUpTicket: red }), ...plannedAs('bug') }),
    ).toMatchObject({ source: 'fix_build', key: 'ACME-12' });
    expect(
      await utils.of({ run: runOf({ followUpTicket: waitingRed }), ...plannedAs('bug') }),
    ).toMatchObject({ source: 'fix_build', key: 'ACME-12', pullRequestId: 41 });
    expect(await utils.of({ run: runOf({ followUpTicket: waiting }), ...story })).toEqual({
      source: 'resume',
      key: 'ACME-12',
      status: 'needs_human',
      branch: 'fix/ACME-12',
      type: 'story',
    });
    expect(story.asked).toEqual(['ACME-12']);
  });

  test('Given neither, when the ticket is read, then the session is for none, and no kind is asked', async () => {
    const none = plannedAs('bug');

    expect(await utils.of({ run: runOf({}), ...none })).toBeNull();
    expect(none.asked).toEqual([]);
  });
});

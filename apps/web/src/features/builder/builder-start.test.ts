import { describe, expect, test } from 'vitest';
import { CHECKOUT, INSTALMENTS, ME, MY_ACCOUNTS, projectTicket } from '@/mocks/fixtures/builder';
import { builderStartOf, startableFirst, startBodyOf } from './builder-start';

// Proves whether a row of Start Workflow can start and how (`builderStartOf`): where one
// repository rule names it, in the Builder, or blocked with its reason — a ticket in progress
// starting only when assigned to the credential's account or cancelled in the Builder —; the
// startable rows first; and the body of Start, with or without a plan, on a branch chosen.
describe('builderStartOf', () => {
  test('Given a ticket one repository rule names, when its start is asked, then it can start there', () => {
    expect(builderStartOf(projectTicket(), [])).toEqual({
      kind: 'startable',
      repositories: [CHECKOUT],
    });
  });

  test('Given a ticket in the Builder, when its start is asked, then its row links to its flow', () => {
    expect(builderStartOf(projectTicket({ builder: { id: 'bt-1' } }), [])).toEqual({
      kind: 'inBuilder',
      id: 'bt-1',
    });
  });

  test('Given a ticket of a plan, one a resolver holds, one in progress on its tracker, a done one, an epic, and one no rule names, when asked, then each says why it cannot start', () => {
    const reasons = [
      projectTicket({ plan: { id: 'p', title: 'Refunds', position: 1, projectName: 'x' } }),
      projectTicket({
        tracked: {
          id: 't',
          projectId: 'p',
          projectName: 'x',
          slot: 1,
          status: 'pr_open',
          pullRequestId: 3,
          resumeAs: null,
        },
      }),
      projectTicket({ status: 'Code Review', statusCategory: 'in_progress' }),
      projectTicket({ statusCategory: 'done' }),
      projectTicket({ issueType: 'Epic', isEpic: true }),
      projectTicket({ repositories: [] }),
    ].map((ticket) => builderStartOf(ticket, []));

    expect(reasons).toEqual(
      ['ofPlan', 'tracked', 'inProgress', 'done', 'epic', 'needsRule'].map((reason) => ({
        kind: 'blocked',
        reason,
      })),
    );
  });

  test('Given a ticket cancelled in the Builder, still in progress on its tracker, when its start is asked, then it can start again; one declined in progress cannot, and one declined back to To Do can', () => {
    const resolverTicket = (status: 'cancelled' | 'declined') => ({
      id: 't',
      projectId: 'p',
      projectName: 'x',
      slot: 1,
      status,
      pullRequestId: 3,
      resumeAs: null,
    });
    expect(
      builderStartOf(
        projectTicket({
          status: 'In Progress',
          statusCategory: 'in_progress',
          tracked: resolverTicket('cancelled'),
        }),
        [],
      ).kind,
    ).toBe('startable');
    expect(
      builderStartOf(
        projectTicket({
          status: 'In Progress',
          statusCategory: 'in_progress',
          tracked: resolverTicket('declined'),
        }),
        [],
      ),
    ).toEqual({ kind: 'blocked', reason: 'inProgress' });
    expect(builderStartOf(projectTicket({ tracked: resolverTicket('declined') }), []).kind).toBe(
      'startable',
    );
  });

  test('Given a ticket in progress on its tracker, when its start is asked, then it can start when it is assigned to the account of the credential, and not when it is somebody else’s or the account is unknown', () => {
    // A ticket in progress on its tracker, assigned to the account given.
    const inProgressOf = (assignee: string | null, assigneeId: string | null) =>
      projectTicket({ status: 'In Progress', statusCategory: 'in_progress', assignee, assigneeId });
    const mine = inProgressOf(ME.name, ME.id);
    const theirs = inProgressOf('Luca Bianchi', 'luca');
    const unassigned = inProgressOf(null, null);

    expect(builderStartOf(mine, MY_ACCOUNTS).kind).toBe('startable');
    expect(builderStartOf(theirs, MY_ACCOUNTS)).toEqual({
      kind: 'blocked',
      reason: 'inProgress',
    });
    expect(builderStartOf(unassigned, MY_ACCOUNTS).kind).toBe('blocked');
    expect(builderStartOf(mine, []).kind).toBe('blocked');
  });

  test('Given a ticket in the Builder that is also of its plan, when asked, then the Builder wins', () => {
    const ticket = projectTicket({
      builder: { id: 'bt-1' },
      plan: { id: 'p', title: 'PAYX-1', position: 1, projectName: 'x' },
    });

    expect(builderStartOf(ticket, []).kind).toBe('inBuilder');
  });
});

describe('startableFirst', () => {
  test('Given rows that can start and rows that cannot, when ordered, then the ones that can start come first, in their order', () => {
    const blocked = projectTicket({ key: 'PAYX-1', repositories: [] });
    const first = projectTicket({ key: 'PAYX-2', repositories: [CHECKOUT, INSTALMENTS] });
    const second = projectTicket({ key: 'PAYX-3' });

    expect(startableFirst([blocked, first, second], []).map((ticket) => ticket.key)).toEqual([
      'PAYX-2',
      'PAYX-3',
      'PAYX-1',
    ]);
  });
});

describe('startBodyOf', () => {
  test('Given a ticket and its repository, when it starts with or without a plan, then the body says which, on a new branch: none sent', () => {
    expect(startBodyOf('PAYX-1501', 'p-checkout', 'withPlan', null)).toEqual({
      key: 'PAYX-1501',
      projectId: 'p-checkout',
      withPlan: true,
      branch: undefined,
    });
    expect(startBodyOf('PAYX-1501', 'p-checkout', 'withoutPlan', null)).toMatchObject({
      withPlan: false,
    });
  });

  test('Given an existing branch chosen, when it starts, then the body names it (D136)', () => {
    expect(startBodyOf('PAYX-1501', 'p-checkout', 'withPlan', 'PAYX-1501-spike')).toMatchObject({
      branch: 'PAYX-1501-spike',
    });
  });
});

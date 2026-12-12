import { describe, expect, test } from 'vitest';
import { ImportedTicketUtils } from '../../src/plans/utils/imported-ticket.utils';

// ImportedTicketUtils: a ticket of the tracker as T1 of its plan — its key, summary, description,
// priority and the branch chosen at Start (D136) kept; a type or a priority a plan does not have
// read as a task and the default; story points made the nearest of the scale, the smallest when
// the tracker has none.

const imports = new ImportedTicketUtils();

const detail = (
  overrides: { issueType?: string; priority?: string | null; storyPoints?: number | null } = {},
) => ({
  ticket: {
    key: 'PAY-12',
    summary: 'Checkout fails for Klarna returns',
    status: 'To Do',
    statusCategory: 'todo' as const,
    issueType: overrides.issueType ?? 'Bug',
    priority: overrides.priority === undefined ? 'High' : overrides.priority,
    isEpic: false,
    assignee: null,
    assigneeId: null,
    labels: [],
    components: [],
    projectKey: 'ACME',
    parentKey: null,
    parentSummary: null,
    updated: null,
    sprints: [],
  },
  description: 'It fails.',
  storyPoints: overrides.storyPoints === undefined ? 3 : overrides.storyPoints,
});

describe('ImportedTicketUtils.toTicket', () => {
  test('Given a Jira bug, when it is imported, then T1 keeps its key, summary, description and priority', () => {
    expect(imports.toTicket(detail(), 'checkout', null)).toEqual({
      ticketKey: 'PAY-12',
      branch: null,
      type: 'bug',
      title: 'Checkout fails for Klarna returns',
      impactedService: 'checkout',
      storyPoints: 3,
      priority: 'High',
      description: 'It fails.',
    });
  });

  test('Given an existing branch chosen at Start, when the ticket is imported, then T1 keeps it until its claim (D136)', () => {
    expect(imports.toTicket(detail(), 'checkout', 'PAY-12-spike').branch).toBe('PAY-12-spike');
  });

  test('Given an issue type a plan does not have, when it is imported, then it is a task', () => {
    expect(imports.toTicket(detail({ issueType: 'Sub-task' }), 'checkout', null).type).toBe('task');
  });

  test('Given a priority a plan does not have, when it is imported, then it is the default', () => {
    expect(imports.toTicket(detail({ priority: 'Blocker' }), 'checkout', null).priority).toBe(
      'Medium',
    );
    expect(imports.toTicket(detail({ priority: null }), 'checkout', null).priority).toBe('Medium');
  });
});

describe('ImportedTicketUtils.storyPointsOf', () => {
  test('Given points that are not Fibonacci, when they are imported, then they become the nearest, the lower on a tie', () => {
    expect(imports.storyPointsOf(4)).toBe(3);
    expect(imports.storyPointsOf(7)).toBe(8);
    expect(imports.storyPointsOf(20)).toBe(13);
  });

  test('Given no points on Jira, when they are imported, then they are the smallest', () => {
    expect(imports.storyPointsOf(null)).toBe(1);
  });
});

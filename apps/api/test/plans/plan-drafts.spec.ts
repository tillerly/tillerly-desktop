import { describe, expect, test } from 'vitest';
import { PlanDraftsUtils } from '../../src/plans/drafts/utils/plan-drafts.utils';
import type { PublishedFields } from '../../src/plans/drafts/drafts.interface';
import { ticketDraftBodySchema } from '../../src/plans/drafts/drafts.validators';

// The rules of a ticket draft: earlier blockers pass, a later blocker and the ticket itself are
// refused (`dependencyProblem`); story points off the scale refused and the `priority` and
// `blockedBy` defaults (`ticketDraftBodySchema`); a published ticket changed by a new description,
// points, position or blocker, its blockers compared as a set (`publishedTicketChanged`).

const drafts = new PlanDraftsUtils();

describe('dependencyProblem', () => {
  test('Given blockers before the ticket, when checked, then there is no problem', () => {
    expect(
      drafts.dependencyProblem({
        ticketId: 't3',
        position: 3,
        blockers: [
          { id: 't1', position: 1 },
          { id: 't2', position: 2 },
        ],
      }),
    ).toBeNull();
  });

  test('Given a blocker after the ticket, when checked, then it explains the order', () => {
    expect(
      drafts.dependencyProblem({
        ticketId: 't1',
        position: 1,
        blockers: [{ id: 't2', position: 2 }],
      }),
    ).toBe(
      'a ticket can only be blocked by tickets before it: keep its blockers earlier in the order',
    );
  });

  test('Given the ticket among its own blockers, when checked, then it refuses', () => {
    expect(
      drafts.dependencyProblem({
        ticketId: 't1',
        position: 2,
        blockers: [{ id: 't1', position: 1 }],
      }),
    ).toBe('a ticket cannot block itself');
  });
});

describe('ticketDraftBodySchema', () => {
  test('Given story points that are not Fibonacci, when validated, then it fails', () => {
    // when
    const result = ticketDraftBodySchema.safeParse({
      projectId: 'p',
      type: 'task',
      title: 'add index',
      impactedService: 'os-indexer',
      storyPoints: 4,
      description: 'x',
    });

    // then
    expect(result.success).toBe(false);
  });

  test('Given a valid draft, when validated, then priority and blockers get their defaults', () => {
    // when
    const result = ticketDraftBodySchema.parse({
      projectId: 'p',
      type: 'story',
      title: 'add index',
      impactedService: 'os-indexer',
      storyPoints: 5,
      description: 'x',
    });

    // then
    expect(result).toMatchObject({ priority: 'Medium', blockedBy: [] });
  });
});

describe('publishedTicketChanged', () => {
  const before: PublishedFields = {
    title: 'add field',
    impactedService: 'api',
    storyPoints: 3,
    priority: 'Medium',
    description: 'x',
    position: 2,
    blockedBy: ['t1'],
  };

  test('Given the same fields and the same blockers in another order, when compared, then nothing changed on Jira', () => {
    expect(
      drafts.publishedTicketChanged({
        before: { ...before, blockedBy: ['t1', 't0'] },
        after: { ...before, blockedBy: ['t0', 't1'] },
      }),
    ).toBe(false);
  });

  test('Given a new description, points, position or blocker, when compared, then the ticket changed', () => {
    expect(drafts.publishedTicketChanged({ before, after: { ...before, description: 'y' } })).toBe(
      true,
    );
    expect(drafts.publishedTicketChanged({ before, after: { ...before, storyPoints: 5 } })).toBe(
      true,
    );
    expect(drafts.publishedTicketChanged({ before, after: { ...before, position: 3 } })).toBe(true);
    expect(drafts.publishedTicketChanged({ before, after: { ...before, blockedBy: [] } })).toBe(
      true,
    );
  });
});

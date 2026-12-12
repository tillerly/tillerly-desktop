import { describe, expect, test } from 'vitest';
import { z } from 'zod';
import {
  listPullRequestCommentsShape,
  saveTicketDraftShape,
  updatePlanShape,
  updateTicketShape,
} from '../../src/mcp/mcp.validators';
import { TICKET_TITLE_MAX_CHARS } from '../../src/plans/plans.constants';

// Proves that the workflow tools' shapes read the bounds of the dashboard's bodies: a draft's texts
// trimmed and bounded, its story points in the words of `STORY_POINTS`, no default for an update,
// a comment's cursor kept as given and an id given as a number read as text, a plan's title too
// short refused.
const saveTicketDraft = z.object(saveTicketDraftShape);
const updateTicket = z.object(updateTicketShape);
const updatePlan = z.object(updatePlanShape);
const listComments = z.object(listPullRequestCommentsShape);

const DRAFT = {
  repository: 'checkout',
  type: 'task',
  title: '  add a retry to the payment call  ',
  impactedService: 'payments',
  storyPoints: 3,
  description: 'Context',
};

describe('The workflow tools read the bounds of the dashboard’s bodies', () => {
  test('Given a ticket draft of the planner, when it is read, then its texts are trimmed and bounded as the dashboard’s, its story points told in the words of STORY_POINTS', () => {
    expect(saveTicketDraft.parse(DRAFT).title).toBe('add a retry to the payment call');
    expect(
      saveTicketDraft.safeParse({ ...DRAFT, title: 'x'.repeat(TICKET_TITLE_MAX_CHARS + 1) })
        .success,
    ).toBe(false);
    const points = saveTicketDraft.safeParse({ ...DRAFT, storyPoints: 4 });
    expect(points.error?.issues[0]?.message).toBe(
      'story points are Fibonacci: 1, 2, 3, 5, 8 or 13',
    );
  });

  test('Given a draft that names neither priority nor blockers, when it is read, then none is given: an update keeps what the draft had', () => {
    const read = saveTicketDraft.parse(DRAFT);

    expect(read.priority).toBeUndefined();
    expect(read.blockedBy).toBeUndefined();
  });

  test('Given a resolver’s ticket update, when it is read, then a comment’s cursor is kept as given, an id given as a number is text, both bounded as the human’s patch', () => {
    expect(
      updateTicket.parse({
        ticketKey: 'PAY-1',
        lastCommentSeen: '2026-11-10T09:00:00.000000+00:00|4242',
      }).lastCommentSeen,
    ).toBe('2026-11-10T09:00:00.000000+00:00|4242');
    expect(updateTicket.parse({ ticketKey: 'PAY-1', lastCommentSeen: 4242 }).lastCommentSeen).toBe(
      '4242',
    );
    expect(
      updateTicket.safeParse({ ticketKey: 'PAY-1', lastCommentSeen: 'x'.repeat(201) }).success,
    ).toBe(false);
    expect(updateTicket.parse({ ticketKey: 'PAY-1', notes: '  waiting for QA  ' }).notes).toBe(
      'waiting for QA',
    );
  });

  test('Given a plan’s title from the planner, when it is too short, then it is refused as the dashboard refuses it', () => {
    expect(updatePlan.safeParse({ title: 'ab' }).success).toBe(false);
    expect(updatePlan.parse({ title: '  Retry the payments  ' }).title).toBe('Retry the payments');
  });

  test('Given the comments of a pull request asked after a cursor, when the arguments are read, then the cursor is kept as given, a bare id of a prompt written before (afterId) as text, and none is no cursor', () => {
    expect(listComments.parse({ pullRequestId: 7, after: '2026-11-01T12:00:00Z|88' })).toEqual({
      pullRequestId: 7,
      after: '2026-11-01T12:00:00Z|88',
      afterId: null,
    });
    expect(listComments.parse({ pullRequestId: 7, afterId: 88 })).toMatchObject({
      after: null,
      afterId: '88',
    });
    expect(listComments.parse({ pullRequestId: 7 })).toMatchObject({ after: null, afterId: null });
    expect(listComments.safeParse({ pullRequestId: 7, after: 'x'.repeat(201) }).success).toBe(
      false,
    );
  });
});

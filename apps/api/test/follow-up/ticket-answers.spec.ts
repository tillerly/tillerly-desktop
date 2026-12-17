import { describe, expect, test } from 'vitest';
import { TicketAnswersUtils } from '../../src/follow-up/utils/ticket-answers.utils';
import { TicketSessionsUtils } from '../../src/work/tickets/utils/ticket-sessions.utils';
// `TicketAnswersUtils`: `sinceOf` — an answer written while the session that asked still runs
// counts; a session queued after the question moves the start past its end, one still running moves
// nothing; with no `waitingSince`, its `updatedAt`; a ticket whose pull request is open (D82) from
// the end of its last session, whenever it was queued, else its `updatedAt` —; `answersAfter`, the
// comments after the start across a time offset; a comment of an integration answering nothing.
//
// The answer written while the session that asked still runs was seen failing with the previous
// rule, the last session's end.

const answers = new TicketAnswersUtils(new TicketSessionsUtils());

const comment = (id: string, created: string, fromIntegration = false) => ({
  id,
  created,
  fromIntegration,
  author: null,
});

const at = (time: string) => new Date(`2026-10-01T${time}:00Z`);

// A ticket set needs_human at 09:00 by the session that asked, queued at 08:00 and ended at 09:30.
const window = (sessions: { queuedAt: string; finishedAt: string | null }[] = []) => ({
  status: 'needs_human' as const,
  waitingSince: at('09:00'),
  updatedAt: at('09:00'),
  sessions: [
    { queuedAt: at('08:00'), finishedAt: at('09:30') },
    ...sessions.map(({ queuedAt, finishedAt }) => ({
      queuedAt: at(queuedAt),
      finishedAt: finishedAt === null ? null : at(finishedAt),
    })),
  ],
});

describe('sinceOf', () => {
  test('Given an answer written while the session that asked was still running, when the ticket is listened to, then it is an answer', () => {
    // given
    const since = answers.sinceOf(window());

    // then
    expect(since).toEqual(at('09:00'));
    expect(
      answers
        .answersAfter({ comments: [comment('20', '2026-10-01T09:10:00.000+0000')], since })
        .map((answer) => answer.id),
    ).toEqual(['20']);
  });

  test('Given a session queued after the question, when it ended, then the answers start after its end', () => {
    // a follow-up that read the answers, or one cancelled or failed: the same answer queues no other
    expect(answers.sinceOf(window([{ queuedAt: '09:40', finishedAt: '10:15' }]))).toEqual(
      at('10:15'),
    );
  });

  test('Given a session queued after the question and not ended, when the ticket is listened to, then it moves nothing', () => {
    expect(answers.sinceOf(window([{ queuedAt: '09:40', finishedAt: null }]))).toEqual(at('09:00'));
  });

  test('Given a ticket waiting from before its moment was recorded, when it is listened to, then the answers start after its last change', () => {
    expect(
      answers.sinceOf({
        status: 'needs_human',
        waitingSince: null,
        updatedAt: at('09:05'),
        sessions: [],
      }),
    ).toEqual(at('09:05'));
  });

  test('Given a ticket whose pull request is open, when it is listened to, then a comment is new after the end of its last session, whenever that one was queued (D82)', () => {
    // its first session pushed it and ended at 09:30, a review queued long before ended at 11:00
    const open = {
      status: 'pr_open' as const,
      waitingSince: null,
      updatedAt: at('11:05'),
      sessions: [
        { queuedAt: at('08:00'), finishedAt: at('09:30') },
        { queuedAt: at('07:00'), finishedAt: at('11:00') },
        { queuedAt: at('11:10'), finishedAt: null },
      ],
    };
    const since = answers.sinceOf(open);

    expect(since).toEqual(at('11:00'));
    expect(
      answers
        .answersAfter({
          // the session's own comment, written before it ended, and the member's after it
          comments: [
            comment('31', '2026-10-01T10:55:00.000+0000'),
            comment('32', '2026-10-01T11:02:00.000+0000'),
          ],
          since,
        })
        .map((answer) => answer.id),
    ).toEqual(['32']);
  });

  test('Given a ticket whose pull request is open and no session ended on it, when it is listened to, then a comment is new after its last change', () => {
    expect(
      answers.sinceOf({
        status: 'pr_open',
        waitingSince: null,
        updatedAt: at('09:05'),
        sessions: [],
      }),
    ).toEqual(at('09:05'));
  });
});

describe('answersAfter', () => {
  test('Given the comments of a ticket, when read, then the answers are the ones written after the last session ended', () => {
    // given
    const since = new Date('2026-10-01T09:30:00Z');
    const comments = [
      comment('12', '2026-10-01T10:05:00.000+0200'),
      comment('11', '2026-10-01T09:29:00.000+0000'),
      comment('10', '2026-10-01T09:00:00.000+0000'),
    ];

    // then: 10:05 in Rome is 08:05 UTC, before the session ended
    expect(answers.answersAfter({ comments, since })).toEqual([]);
    expect(
      answers
        .answersAfter({
          comments: [comment('13', '2026-10-01T09:31:00.000+0000'), ...comments],
          since,
        })
        .map((answer) => answer.id),
    ).toEqual(['13']);
  });

  test('Given a comment of an integration (Jira automation), when read, then it answers nothing', () => {
    expect(
      answers.answersAfter({
        comments: [comment('14', '2026-10-01T11:00:00.000+0000', true)],
        since: new Date('2026-10-01T09:30:00Z'),
      }),
    ).toEqual([]);
  });
});

describe('outcomeOf', () => {
  test('Given no answer after the window, when read, then the ticket is left; given one, it is answered', () => {
    expect(answers.outcomeOf([])).toBe('none');
    expect(answers.outcomeOf([comment('7', '2026-10-01T10:00:00Z')])).toBe('answered');
  });
});

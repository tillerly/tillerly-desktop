import { describe, expect, test } from 'vitest';
import { TicketSessionsUtils } from '../../src/work/tickets/utils/ticket-sessions.utils';
// What Resume starts (`TicketSessionsUtils.resumeAsOf`): a fix of a red build, a review of an open
// pull request with a green, running or no build, nothing with a session on it, a resumption of a
// ticket waiting for a human or left in progress, nothing on a pushed, merged, declined or
// cancelled one; what a follow-up is (`followUpKindOf`); and the session that ended last
// (`lastEndedOf`).

const sessions = new TicketSessionsUtils();

describe('TicketSessionsUtils.resumeAsOf', () => {
  test('Given an open pull request with a red build and no session, when asked, then Resume fixes the build', () => {
    expect(
      sessions.resumeAsOf({ status: 'pr_open', sessions: ['succeeded'], headBuild: 'failed' }),
    ).toBe('fix_build');
  });

  test('Given an open pull request with a green, running or no build, when asked, then Resume reads its comments', () => {
    expect(sessions.resumeAsOf({ status: 'pr_open', sessions: [], headBuild: 'passed' })).toBe(
      'review',
    );
    expect(sessions.resumeAsOf({ status: 'pr_open', sessions: [], headBuild: 'running' })).toBe(
      'review',
    );
    expect(sessions.resumeAsOf({ status: 'pr_open', sessions: [], headBuild: 'waiting' })).toBe(
      'review',
    );
  });

  test('Given an open pull request with a session queued on the ticket, when asked, then it cannot be resumed again', () => {
    expect(
      sessions.resumeAsOf({ status: 'pr_open', sessions: ['queued'], headBuild: 'failed' }),
    ).toBeNull();
    expect(
      sessions.resumeAsOf({ status: 'pr_open', sessions: ['running'], headBuild: 'passed' }),
    ).toBeNull();
  });

  test('Given a ticket waiting for a human with a red build, when asked, then Resume fixes the build first; with any other build, or left in progress, it resumes it', () => {
    expect(sessions.resumeAsOf({ status: 'needs_human', sessions: [], headBuild: 'failed' })).toBe(
      'fix_build',
    );
    expect(sessions.resumeAsOf({ status: 'needs_human', sessions: [], headBuild: 'passed' })).toBe(
      'resume',
    );
    expect(
      sessions.resumeAsOf({ status: 'in_progress', sessions: ['failed'], headBuild: 'failed' }),
    ).toBe('resume');
  });

  test('Given a pushed, merged, declined or cancelled ticket, when asked, then it cannot be resumed', () => {
    for (const status of ['pushed', 'merged', 'declined', 'cancelled'] as const) {
      expect(sessions.resumeAsOf({ status, sessions: [], headBuild: 'failed' })).toBeNull();
      expect(sessions.resumableStatus({ status })).toBe(false);
    }
  });
});

describe('TicketSessionsUtils.followUpKindOf', () => {
  test('Given a ticket left in progress, when its follow-up is asked, then it resumes it, whatever its build', () => {
    expect(sessions.followUpKindOf({ status: 'in_progress', headBuild: 'failed' })).toBe('resume');
    expect(sessions.followUpKindOf({ status: 'in_progress', headBuild: 'passed' })).toBe('resume');
  });

  test('Given a ticket waiting for a human, when its follow-up is asked, then a red build is fixed first and anything else resumes it', () => {
    expect(sessions.followUpKindOf({ status: 'needs_human', headBuild: 'failed' })).toBe(
      'fix_build',
    );
    expect(sessions.followUpKindOf({ status: 'needs_human', headBuild: 'passed' })).toBe('resume');
    expect(sessions.followUpKindOf({ status: 'needs_human', headBuild: 'running' })).toBe('resume');
    expect(sessions.followUpKindOf({ status: 'needs_human', headBuild: 'waiting' })).toBe('resume');
  });

  test('Given any other ticket, when its follow-up is asked, then a red build is fixed and anything else has its comments read', () => {
    expect(sessions.followUpKindOf({ status: 'pr_open', headBuild: 'failed' })).toBe('fix_build');
    expect(sessions.followUpKindOf({ status: 'pushed', headBuild: 'failed' })).toBe('fix_build');
    expect(sessions.followUpKindOf({ status: 'pr_open', headBuild: 'running' })).toBe('review');
    expect(sessions.followUpKindOf({ status: 'pushed', headBuild: 'waiting' })).toBe('review');
  });
});

describe('TicketSessionsUtils.lastEndedOf', () => {
  test('Given sessions ended in any order and one still running, when the last ended is asked, then it is the one that ended last; with none ended, there is none', () => {
    const at = (time: string) => new Date(`2026-10-14T${time}:00.000Z`);

    expect(
      sessions.lastEndedOf([
        { id: 'a', finishedAt: at('10:00') },
        { id: 'b', finishedAt: at('11:00') },
        { id: 'c', finishedAt: null },
        { id: 'd', finishedAt: at('09:00') },
      ])?.id,
    ).toBe('b');
    expect(sessions.lastEndedOf([{ finishedAt: null }])).toBeNull();
  });
});

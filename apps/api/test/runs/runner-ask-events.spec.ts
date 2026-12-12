import { describe, expect, test } from 'vitest';
import type { RunnerAsk } from '../../src/runners/runners.interface';
import { RunnerAskEventsUtils } from '../../src/runs/remote-runner/utils/runner-ask-events.utils';

// RunnerAskEventsUtils: what a page's ask of a person's Runner (check, usage, scan, worktrees)
// writes on its stream — the API's time of the ask and the tenant that asked —, a deletion naming
// its worktree too.

const events = new RunnerAskEventsUtils();
const ASKED_AT = new Date('2026-12-01T10:00:00.000Z');

const askOf = (request: RunnerAsk['request'], worktree: string | null = null): RunnerAsk => ({
  userId: 'user-bea',
  tenantId: 'tenant-acme',
  request,
  askedAt: ASKED_AT,
  worktree,
});

describe("RunnerAskEventsUtils: what a page's ask writes on its person's Runner's stream", () => {
  test.each(['check', 'usage', 'scan', 'worktrees'] as const)(
    'Given a %s asked, when it is written, then it says when, by the API’s clock, and the tenant that asked',
    (request) => {
      expect(events.eventOf(askOf(request))).toStrictEqual({
        askedAt: ASKED_AT.toISOString(),
        tenantId: 'tenant-acme',
      });
    },
  );

  test('Given a deletion asked, when it is written, then it names the worktree too', () => {
    expect(events.eventOf(askOf('removeWorktree', '0123456789abcdef'))).toStrictEqual({
      askedAt: ASKED_AT.toISOString(),
      tenantId: 'tenant-acme',
      worktree: '0123456789abcdef',
    });
  });
});

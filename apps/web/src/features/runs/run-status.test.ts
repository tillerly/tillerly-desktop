import { describe, expect, test } from 'vitest';
import { RUNNER_DISCONNECTED } from '@tillerly/contracts/runs/runs.constants';
import { failureOf, isActive, isStoppable, runStatusBadge, waitingReasonOf } from './run-status';

const BLOCKED = 'The Bitbucket credential expired on 2026-10-05: renew it on the Connectors page';
const AWAY = RUNNER_DISCONNECTED;

describe('runStatusBadge', () => {
  test('Given a queued session with a blocked reason, when its badge shows, then it says Waiting in the tone of what needs the member', () => {
    expect(runStatusBadge({ status: 'queued', blocked: true })).toEqual({
      tone: 'needs-you',
      label: 'status.waiting',
      live: false,
    });
  });

  test('Given a queued session that is not blocked, when its badge shows, then it says Queued in the tone of what waits on somebody else', () => {
    expect(runStatusBadge({ status: 'queued', blocked: false })).toEqual({
      tone: 'waiting',
      label: 'status.queued',
      live: false,
    });
  });

  test('Given a running session whose Runner is not connected, when its badge shows, then it is running, with the spinner', () => {
    expect(runStatusBadge({ status: 'running', blocked: true })).toEqual({
      tone: 'accent',
      label: 'status.running',
      live: true,
    });
  });
});

describe('waitingReasonOf', () => {
  test('Given a queued session with a blocked reason, when it is shown, then the reason says why it waits', () => {
    expect(waitingReasonOf({ status: 'queued', blockedReason: BLOCKED })).toBe(BLOCKED);
  });

  test('Given a running session whose Runner is not connected, when it is shown, then the reason says why it is unattended', () => {
    expect(waitingReasonOf({ status: 'running', blockedReason: AWAY })).toBe(AWAY);
  });

  test('Given a running session with no reason, when it is shown, then it does not wait', () => {
    expect(waitingReasonOf({ status: 'running', blockedReason: null })).toBeNull();
  });

  test('Given a cancelled session that had a blocked reason, when it is shown, then it no longer waits', () => {
    expect(waitingReasonOf({ status: 'cancelled', blockedReason: BLOCKED })).toBeNull();
  });
});

describe('failureOf', () => {
  test('Given a failed and a cancelled session, when the table shows them, then only the failed one shows its error', () => {
    const error = 'The harness exited with code 1 without a result';
    expect([
      failureOf({ status: 'failed', error }),
      failureOf({ status: 'cancelled', error: 'Cancelled from the dashboard' }),
    ]).toEqual([error, null]);
  });
});

describe('isStoppable', () => {
  test('Given an active session, when its owner or a colleague reads it, then only its owner may stop it; an ended one is stopped by nobody', () => {
    expect(isStoppable('running', true)).toBe(true);
    expect(isStoppable('queued', true)).toBe(true);
    expect(isStoppable('running', false)).toBe(false);
    expect(isStoppable('succeeded', true)).toBe(false);
  });
});

describe('isActive', () => {
  test('Given every status, when asked whether the session can still change, then only queued and running can', () => {
    const statuses = ['queued', 'running', 'succeeded', 'failed', 'cancelled'] as const;
    expect(statuses.filter(isActive)).toEqual(['queued', 'running']);
  });
});

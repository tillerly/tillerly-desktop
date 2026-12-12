import type { LogKind } from '@tillerly/runner/protocol/runs/runs.types';
import { describe, expect, test } from 'vitest';
import { builderTicket, steps, withSessions } from '@/mocks/fixtures/builder';
import { isAtEnd, streamLinesOf, streamStepOf, withStep } from './ticket-stream';
import type { RunLogView } from '@tillerly/contracts/runs/views/views.types';

// The stream of a Builder ticket's page: the Step it shows — the URL's, else the last a session
// worked on, else the one waiting for the member —, a session's log condensed, and whether it
// follows the end.

// Its plan done by the planner's session, its resolver's session at work.
const RESOLVING = builderTicket({
  currentStep: 'resolve',
  steps: withSessions(steps({ plan: 'done', publish: 'skipped', resolve: 'running' }), {
    plan: 'run-plan',
    resolve: 'run-resolve',
  }),
});

const line = (seq: number, kind: LogKind, message: string): RunLogView => ({
  seq,
  at: '2026-11-13T09:41:00.000Z',
  kind,
  nested: false,
  message,
  detail: null,
});

describe('streamStepOf', () => {
  test('Given no Step in the URL, when the page opens, then the stream shows the last Step a session worked on', () => {
    expect(streamStepOf(RESOLVING, null)?.step).toBe('resolve');
  });

  test('Given a Step in the URL, when the page opens, then the stream shows it, a session or not', () => {
    expect(streamStepOf(RESOLVING, 'plan')?.step).toBe('plan');
    expect(streamStepOf(RESOLVING, 'qa')?.step).toBe('qa');
  });

  test('Given a word in the URL that is no Step, when the page opens, then it is ignored', () => {
    expect(streamStepOf(RESOLVING, 'deploy')?.step).toBe('resolve');
  });

  test('Given no session yet, when the page opens, then the stream shows the Step that waits for the member', () => {
    const qa = builderTicket({
      currentStep: 'pull_request',
      steps: steps({ resolve: 'done', pull_request: 'waiting', ci: 'done', qa: 'needs_you' }),
    });

    expect(streamStepOf(qa, null)?.step).toBe('qa');
  });

  test('Given a Step chosen, when the URL is written, then the status of the list is kept', () => {
    expect(withStep(new URLSearchParams('status=done'), 'ci').toString()).toBe(
      'status=done&step=ci',
    );
  });
});

describe('streamLinesOf', () => {
  test('Given a session log, when it is condensed, then what the harness says of itself and the retries go, and a message keeps its first line', () => {
    const lines = streamLinesOf([
      line(1, 'system', 'Session started in /work'),
      line(2, 'text', 'I read the export first.\nThen the CSV writer.'),
      line(3, 'tool', 'Read src/invoices/export.ts'),
      line(4, 'retry', 'The API is overloaded: retrying in 2 s'),
      line(5, 'tool_error', 'npm test: 1 failed'),
      line(6, 'result', 'Pushed the branch'),
    ]);

    expect(lines.map((kept) => [kept.seq, kept.kind, kept.text])).toEqual([
      [2, 'text', 'I read the export first.'],
      [3, 'tool', 'Read src/invoices/export.ts'],
      [5, 'tool_error', 'npm test: 1 failed'],
      [6, 'result', 'Pushed the branch'],
    ]);
  });
});

describe('isAtEnd', () => {
  test('Given the stream scrolled to its end, or within a row of it, when it is read, then it follows; scrolled up, it does not', () => {
    expect(isAtEnd({ scrollTop: 600, scrollHeight: 1000, clientHeight: 400 })).toBe(true);
    expect(isAtEnd({ scrollTop: 580, scrollHeight: 1000, clientHeight: 400 })).toBe(true);
    expect(isAtEnd({ scrollTop: 200, scrollHeight: 1000, clientHeight: 400 })).toBe(false);
  });
});

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { ControlPlane } from '../../src/control-plane/control-plane.port';
import { RunnerOutboxService } from '../../src/control-plane/outbox/runner-outbox.service';
import { PauseUtils } from '../../src/common/utils/pause.utils';
import type { OutboxSettlement } from '../../src/control-plane/control-plane.interface';
import type { PostOutcome, RunReport } from '../../src/control-plane/control-plane.types';
import {
  RUNNER_LINE_MAX_CHARS,
  RUNNER_LOG_BATCH_LINES,
} from '../../src/protocol/runs/remote-runner/remote-runner.constants';
import { TextUtils } from '../../src/common/utils/text.utils';

// RunnerOutboxService over an API scripted by path: reports made offline sent in order once the
// hello is answered, a run's lines in one POST and its result settling it; a failed report sent
// again numbered as before; offline, it stops and keeps the rest; a run the API no longer follows
// dropped and settled unknown; lines split over POSTs, a long line cut; a Permission request posted
// to its route in order (D154).

interface Sent {
  path: string;
  body: object;
}

// The API as the outbox sees it: each report answered as the test scripts, by its path.
const outboxOver = (answer: (path: string) => PostOutcome = () => 'delivered') => {
  const sent: Sent[] = [];
  const settled: OutboxSettlement[] = [];
  const api = {
    // Each report by the route its HTTP adapter sends it to.
    report: (runId: string, report: RunReport, body: object) => {
      const path = `runs/${runId}/${report}`;
      sent.push({ path, body });
      return Promise.resolve(answer(path));
    },
  } as unknown as ControlPlane;
  const outbox = new RunnerOutboxService(api, new PauseUtils(), new TextUtils());
  outbox.settled.subscribe((settlement) => settled.push(settlement));
  return { outbox, sent, settled };
};

const RESULT = {
  ended: 'finished' as const,
  result: null,
  failure: 'Cancelled from the dashboard',
  failureKind: 'cancelled' as const,
  sessionId: null,
  sandbox: null,
  refusedFolders: [],
};

// What a job of a run reports, in the order it happened.
const reportRun = (outbox: RunnerOutboxService, runId: string, lines = 2) => {
  outbox.push({ runId, message: { kind: 'accepted' } });
  for (let seq = 2; seq < 2 + lines; seq += 1) {
    outbox.pushLine(runId, { seq, kind: 'text', message: `line ${seq}` });
  }
  outbox.push({ runId, message: { kind: 'init', event: { type: 'init', mcpServers: [] } } });
  outbox.push({ runId, message: { kind: 'result', body: RESULT } });
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('RunnerOutboxService: the reports wait while the API cannot be reached', () => {
  test('Given reports made while offline, when the hello is answered, then they are sent in order, the lines of a run in one POST, and the result settles the run', async () => {
    const { outbox, sent, settled } = outboxOver();

    reportRun(outbox, 'run-1');
    await vi.advanceTimersByTimeAsync(0);
    expect(sent).toEqual([]);

    outbox.goOnline();
    await vi.advanceTimersByTimeAsync(0);

    expect(sent.map((report) => report.path)).toEqual([
      'runs/run-1/accepted',
      'runs/run-1/logs',
      'runs/run-1/init',
      'runs/run-1/result',
    ]);
    expect(sent[1]?.body).toEqual({
      lines: [
        { seq: 2, kind: 'text', message: 'line 2' },
        { seq: 3, kind: 'text', message: 'line 3' },
      ],
    });
    expect(settled).toEqual([{ runId: 'run-1', ending: 'delivered' }]);
    expect(outbox.pending).toEqual([]);
  });

  test('Given an API that fails a report (it is restarting), when the outbox drains, then the same report is sent again, numbered as before', async () => {
    let failures = 1;
    const { outbox, sent } = outboxOver((path) =>
      path.endsWith('/logs') && failures-- > 0 ? 'failed' : 'delivered',
    );
    outbox.goOnline();

    reportRun(outbox, 'run-1', 1);
    await vi.advanceTimersByTimeAsync(5_000);

    const logs = sent.filter((report) => report.path.endsWith('/logs'));
    expect(logs).toHaveLength(2);
    expect(logs[0]?.body).toEqual(logs[1]?.body);
    expect(sent.at(-1)?.path).toBe('runs/run-1/result');
  });

  test('Given the stream gone while a report fails, when the outbox goes offline, then it stops sending and keeps what is left', async () => {
    const { outbox, sent } = outboxOver(() => 'failed');
    outbox.goOnline();

    reportRun(outbox, 'run-1', 1);
    await vi.advanceTimersByTimeAsync(0);
    outbox.goOffline();
    await vi.advanceTimersByTimeAsync(5_000);

    // the one attempt before the stream went, nothing after it
    expect(sent.map((report) => report.path)).toEqual(['runs/run-1/accepted']);
    expect(outbox.pending).toHaveLength(4);
  });

  test('Given a run the API follows no longer, when it answers so, then every report of that run is dropped and the run settled unknown, the others still sent', async () => {
    const { outbox, sent, settled } = outboxOver((path) =>
      path.startsWith('runs/run-1/') ? 'unknown_run' : 'delivered',
    );
    reportRun(outbox, 'run-1');
    reportRun(outbox, 'run-2');

    outbox.goOnline();
    await vi.advanceTimersByTimeAsync(0);

    expect(sent.map((report) => report.path)).toEqual([
      'runs/run-1/accepted',
      'runs/run-2/accepted',
      'runs/run-2/logs',
      'runs/run-2/init',
      'runs/run-2/result',
    ]);
    expect(settled).toEqual([
      { runId: 'run-1', ending: 'unknown' },
      { runId: 'run-2', ending: 'delivered' },
    ]);
  });
});

describe('RunnerOutboxService: what one POST carries', () => {
  test('Given more lines than a body takes, when sent, then they go in several POSTs, in order', async () => {
    const { outbox, sent } = outboxOver();
    const lines = RUNNER_LOG_BATCH_LINES + 50;

    reportRun(outbox, 'run-1', lines);
    outbox.goOnline();
    await vi.advanceTimersByTimeAsync(0);

    const batches = sent
      .filter((report) => report.path.endsWith('/logs'))
      .map((report) => (report.body as { lines: { seq: number }[] }).lines.map((line) => line.seq));
    expect(batches.map((batch) => batch.length)).toEqual([RUNNER_LOG_BATCH_LINES, 50]);
    expect(batches.flat()).toEqual(Array.from({ length: lines }, (_, index) => index + 2));
  });

  test('Given a line longer than a report allows, when it is queued, then its message is cut with an ellipsis', () => {
    const { outbox } = outboxOver();

    outbox.pushLine('run-1', {
      seq: 2,
      kind: 'text',
      message: 'x'.repeat(RUNNER_LINE_MAX_CHARS * 2),
    });

    const [item] = outbox.pending;
    const message = item?.message.kind === 'log' ? item.message.line.message : '';
    expect(message).toHaveLength(RUNNER_LINE_MAX_CHARS);
    expect(message.endsWith('…')).toBe(true);
  });
});

describe('RunnerOutboxService: a Permission request (D154)', () => {
  test('Given a session asking its member while the API is away, when the hello is answered, then the request is posted to its route with its body, in the order it happened', async () => {
    const { outbox, sent } = outboxOver();
    const asked = {
      id: '0f8e8a52-4b6e-4d0e-9a51-8a2f9d1c7b31',
      kind: 'tool' as const,
      target: 'mcp__claude_ai_Datadog__search_logs',
      detail: '{"query":"service:cart"}',
    };
    outbox.pushLine('run-1', { seq: 2, kind: 'text', message: 'line 2' });
    outbox.push({ runId: 'run-1', message: { kind: 'permission', asked } });
    await vi.advanceTimersByTimeAsync(0);
    expect(sent).toEqual([]);

    outbox.goOnline();
    await vi.advanceTimersByTimeAsync(0);

    expect(sent).toEqual([
      { path: 'runs/run-1/logs', body: { lines: [{ seq: 2, kind: 'text', message: 'line 2' }] } },
      { path: 'runs/run-1/permissions', body: asked },
    ]);
  });
});

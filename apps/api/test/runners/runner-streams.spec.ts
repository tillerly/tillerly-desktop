import { afterEach, describe, expect, test, vi } from 'vitest';
import type { Subscription } from 'rxjs';
import type { RunnerRepository } from '../../src/runners/runner.repository';
import type { RunnerStreamsService } from '../../src/runners/runner-streams.service';
import type {
  PairedRunnerRef,
  RunnerAsk,
  RunnerStreamEvent,
} from '../../src/runners/runners.interface';
import type { RunnerLinkPhase, RunnerRequest } from '../../src/runners/runners.types';
import { runnerStreamsOver } from './runner-owners-fixtures';

// The people's Runners' streams (D194): a stream's phase — open, greeted by its hello, arrived once
// its hello is handled — is the one place whether a person's Runner is connected is read from; a
// move from another phase is refused; when the Runner was last seen is written once it arrives and
// once more when its stream closes.

const RUNNER: PairedRunnerRef = { runnerId: 'runner-1', userId: 'user-1', name: 'mac' };
const TENANT = 'tenant-1';

// A page's ask of the Runner, at the epoch.
const askOf = (request: RunnerRequest): RunnerAsk => ({
  userId: RUNNER.userId,
  tenantId: TENANT,
  request,
  askedAt: new Date(0),
  worktree: null,
});

// The streams over a repository that counts when each Runner was seen, and a Runner's stream as Nest
// subscribes it for GET /api/runner/events.
const linked = () => {
  const seen = vi.fn(() => Promise.resolve());
  const streams = runnerStreamsOver({ seen } as unknown as RunnerRepository);
  const heard: RunnerStreamEvent[] = [];
  const closedFor: string[] = [];
  const open = (runner: PairedRunnerRef = RUNNER): Subscription =>
    streams
      .open(runner, (userId) => closedFor.push(userId))
      .subscribe((event) => heard.push(event));
  return { streams, seen, heard, closedFor, open };
};

const phaseOf = (streams: RunnerStreamsService): RunnerLinkPhase => streams.phaseOf(RUNNER.userId);

describe("RunnerStreamsService: a person's stream and its phase", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  test('Given a stream opened, when its hello is received then handled, then it is open, greeted, arrived — connected only once arrived, an ask written only once greeted', () => {
    const { streams, heard, open } = linked();
    expect(phaseOf(streams)).toBe('none');

    const subscription = open();
    expect(phaseOf(streams)).toBe('open');
    expect(streams.isConnected(RUNNER.userId)).toBe(false);
    streams.ask(askOf('check'));
    expect(heard).toEqual([]);

    const stream = streams.greet(RUNNER, []);
    expect(phaseOf(streams)).toBe('greeted');
    expect(streams.isConnected(RUNNER.userId)).toBe(false);
    expect(streams.greetedStreamOf(RUNNER.userId)).toBe(stream);

    streams.arrived(RUNNER, stream);
    expect(phaseOf(streams)).toBe('arrived');
    expect(streams.isConnected(RUNNER.userId)).toBe(true);
    streams.ask(askOf('scan'));
    expect(heard).toEqual([
      { type: 'scan', data: { askedAt: new Date(0).toISOString(), tenantId: TENANT } },
    ]);
    subscription.unsubscribe();
  });

  test('Given a stream greeted, when a second hello comes, then it is refused RUNNER_ALREADY_GREETED; a hello with no stream is refused RUNNER_NOT_CONNECTED, a second stream of the person RUNNER_ALREADY_CONNECTED', () => {
    const { streams, open } = linked();
    expect(() => streams.greet(RUNNER, [])).toThrow(
      expect.objectContaining({ code: 'RUNNER_NOT_CONNECTED' }),
    );

    const subscription = open();
    streams.greet(RUNNER, []);
    expect(() => streams.greet(RUNNER, [])).toThrow(
      expect.objectContaining({ code: 'RUNNER_ALREADY_GREETED' }),
    );
    expect(() => open()).toThrow(expect.objectContaining({ code: 'RUNNER_ALREADY_CONNECTED' }));
    subscription.unsubscribe();
  });

  test('Given a stream that closed while its hello was handled, when its arrival comes, then it does not arrive: no stream, not connected, nothing told', () => {
    const { streams, open, closedFor } = linked();
    const arrivals: string[] = [];
    streams.arrivals.subscribe((stream) => arrivals.push(stream.runner.userId));
    const subscription = open();
    const stream = streams.greet(RUNNER, []);

    subscription.unsubscribe();
    streams.arrived(RUNNER, stream);

    expect(phaseOf(streams)).toBe('none');
    expect(streams.isConnected(RUNNER.userId)).toBe(false);
    expect(arrivals).toEqual([]);
    expect(closedFor).toEqual([RUNNER.userId]);
  });

  test('Given a Runner arrived, when time passes and its stream closes, then when it was seen is written at its arrival, every minute, and once more at its close — no more after', () => {
    vi.useFakeTimers();
    const { streams, seen, open } = linked();
    const subscription = open();
    streams.arrived(RUNNER, streams.greet(RUNNER, []));
    expect(seen).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(60_000 * 2);
    expect(seen).toHaveBeenCalledTimes(3);

    subscription.unsubscribe();
    expect(seen).toHaveBeenCalledTimes(4);
    vi.advanceTimersByTime(60_000 * 2);
    expect(seen).toHaveBeenCalledTimes(4);
  });

  test("Given a Runner arrived, when it is dropped — revoked, replaced —, then its stream is no longer the person's: not connected, and its own close tells nothing", () => {
    const { streams, open, closedFor } = linked();
    const subscription = open();
    streams.arrived(RUNNER, streams.greet(RUNNER, []));

    const dropped = streams.drop(RUNNER.userId);
    expect(phaseOf(streams)).toBe('none');
    expect(streams.isConnected(RUNNER.userId)).toBe(false);

    dropped?.end();
    expect(closedFor).toEqual([]);
    subscription.unsubscribe();
  });
});

import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { defer, EMPTY, type Observable, Subject } from 'rxjs';
import {
  RUNNER_EVENTS,
  RUNNER_KEEPALIVE_MS,
} from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import type { RunnerCapability } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.types';
import { assertFound, assertNoRefusal } from '../common/assert';
import type { DomainError } from '../common/domain-error';
import { ErrorUtils } from '../common/utils/error.utils';
import { KeptAliveStreamUtils } from '../common/utils/kept-alive-stream.utils';
import { OptionalUtils } from '../common/utils/optional.utils';
import { RunnerRepository } from './runner.repository';
import {
  RUNNER_CONNECTED,
  RUNNER_GREETED,
  RUNNER_KEEPALIVE,
  RUNNER_SEEN_EVERY_MS,
  RUNNER_STREAM_MOVES,
} from './runners.constants';
import { RunnerAlreadyConnected, RunnerAlreadyGreeted, RunnerNotConnected } from './runners.errors';
import type { RunnerStream } from './runners-internal.interface';
import type { PairedRunnerRef, RunnerAsk, RunnerStreamEvent } from './runners.interface';
import type { RunnerLinkPhase, RunnerStreamMove } from './runners.types';
import { RunnerAskEventsUtils } from './utils/runner-ask-events.utils';

// The open streams of the people's Runners (GET /api/runner/events), one per person (D175), kept
// alive by a comment until either side closes it (KeptAliveStreamUtils), below every module that
// writes on them (D194): a job of any tenant of the person, a cancel, what a tenant's page asks of the
// Runner. Each stream has a phase — opened, greeted by its hello, arrived once its hello is handled
// (RUNNER_STREAM_MOVES) — which is the one place whether a person's Runner is connected is read from;
// once arrived, when it was last seen is written to its row every RUNNER_SEEN_EVERY_MS, and once
// more when it closes. Each stream that arrives is told on `arrivals`.
@Injectable()
export class RunnerStreamsService implements OnModuleDestroy {
  private readonly logger = new Logger('RunnerStreams');
  // The open streams, by person.
  private readonly streams = new Map<string, RunnerStream>();
  // The streams whose hello was handled, as each arrives: what is sent again to a Runner back.
  private readonly arrivedStreams = new Subject<RunnerStream>();
  readonly arrivals: Observable<RunnerStream> = this.arrivedStreams.asObservable();
  // Why a move is refused: a second hello on a stream, an arrival of a stream not greeted.
  private readonly refusals: Record<RunnerStreamMove, () => DomainError> = {
    greet: () => new RunnerAlreadyGreeted(),
    arrive: () => new RunnerNotConnected(),
  };

  constructor(
    private readonly runners: RunnerRepository,
    private readonly kept: KeptAliveStreamUtils,
    private readonly events: RunnerAskEventsUtils,
    private readonly errors: ErrorUtils,
    private readonly optional: OptionalUtils,
  ) {}

  onModuleDestroy(): void {
    this.streams.forEach((stream) => clearInterval(stream.seen ?? undefined));
    this.arrivedStreams.complete();
  }

  // The stream of a person's Runner. When it closes while it is still theirs, `closed` hears their
  // person: the runs their Runner held wait for it.
  open(runner: PairedRunnerRef, closed: (userId: string) => void): Observable<RunnerStreamEvent> {
    // Checked again when Nest subscribes: two Runners of one person may ask at once.
    this.assertNoStream(runner);
    return defer(() => this.connect(runner, closed));
  }

  // The hello of this Runner, on its open stream, once, with the capabilities it said: from then on
  // it can be told to stop a run.
  greet(runner: PairedRunnerRef, capabilities: readonly RunnerCapability[]): RunnerStream {
    const stream = assertFound(this.streamOf(runner), () => new RunnerNotConnected());
    this.move(stream, 'greet');
    stream.capabilities = capabilities;
    return stream;
  }

  // Its hello is handled: its person's Runner is connected and its jobs are handed over — unless its
  // stream closed meanwhile: a Runner whose stream is gone is not connected.
  arrived(runner: PairedRunnerRef, stream: RunnerStream): void {
    this.optional
      .itemsWhen(this.streamOf(runner) === stream, [stream])
      .forEach((arriving) => this.arrive(runner, arriving));
  }

  // The person's Runner is gone before its stream closes (revoked, or replaced by a new pairing): no
  // tolerance period starts for a Runner that is not coming back. Its stream, to end once its runs
  // are ended.
  drop(userId: string): RunnerStream | null {
    const stream = this.streams.get(userId) ?? null;
    this.streams.delete(userId);
    this.optional.listOf(stream).forEach((dropped) => this.left(dropped));
    return stream;
  }

  push(userId: string, event: RunnerStreamEvent): void {
    this.streams.get(userId)?.push(event);
  }

  greetedStreamOf(userId: string): RunnerStream | null {
    const stream = this.streams.get(userId) ?? null;
    return stream && RUNNER_GREETED[stream.phase] ? stream : null;
  }

  // Where a person's link to their Runner is: their stream's phase, or none open.
  phaseOf(userId: string): RunnerLinkPhase {
    return this.streams.get(userId)?.phase ?? 'none';
  }

  isConnected(userId: string): boolean {
    return RUNNER_CONNECTED[this.phaseOf(userId)];
  }

  // What a tenant's page asks of a person's Runner, with when it asked and the tenant that asked:
  // written on its stream once it said hello. One whose stream is gone meanwhile hears nothing,
  // and the page says it did not answer.
  ask(ask: RunnerAsk): void {
    this.greetedStreamOf(ask.userId)?.push({
      type: RUNNER_EVENTS[ask.request],
      data: this.events.eventOf(ask),
    });
  }

  private connect(
    runner: PairedRunnerRef,
    closed: (userId: string) => void,
  ): Observable<RunnerStreamEvent> {
    this.assertNoStream(runner);
    const kept = this.kept.of<RunnerStreamEvent>({
      first: EMPTY,
      keepalive: RUNNER_KEEPALIVE,
      keepaliveMs: RUNNER_KEEPALIVE_MS,
      closed: () => this.close(stream, closed),
    });
    const stream: RunnerStream = {
      runner,
      push: kept.push,
      end: kept.end,
      phase: 'open',
      capabilities: [],
      seen: null,
    };
    this.streams.set(runner.userId, stream);
    return kept.events;
  }

  // A person's stream closed: their Runner stopped, its stream dropped, it was revoked, or the API is
  // stopping (its dispatch then records nothing). A stream no longer the person's (dropped, or
  // replaced) closes alone.
  private close(stream: RunnerStream, closed: (userId: string) => void): void {
    const { userId } = stream.runner;
    this.optional.itemsWhen(this.streams.get(userId) === stream, [stream]).forEach((closing) => {
      this.streams.delete(userId);
      this.left(closing);
      closed(userId);
    });
  }

  // A stream greeted whose hello is handled: connected, seen now and every RUNNER_SEEN_EVERY_MS, told
  // on `arrivals`.
  private arrive(runner: PairedRunnerRef, stream: RunnerStream): void {
    this.move(stream, 'arrive');
    stream.seen = setInterval(() => this.seen(runner), RUNNER_SEEN_EVERY_MS).unref();
    this.seen(runner);
    this.arrivedStreams.next(stream);
  }

  // A stream taken from the person's: its Runner is seen no more, and when it was last seen is
  // written once more.
  private left(stream: RunnerStream): void {
    clearInterval(stream.seen ?? undefined);
    this.seen(stream.runner);
  }

  // The move's phase is the stream's, or the move is refused; then the stream takes the next.
  private move(stream: RunnerStream, move: RunnerStreamMove): void {
    const transition = RUNNER_STREAM_MOVES[move];
    assertNoRefusal(stream.phase === transition.from ? null : this.refusals[move]());
    stream.phase = transition.to;
  }

  // The stream of this Runner: a stream of the same person opened by a Runner since revoked is not
  // its own.
  private streamOf({ runnerId, userId }: PairedRunnerRef): RunnerStream | null {
    const stream = this.streams.get(userId);
    return stream?.runner.runnerId === runnerId ? stream : null;
  }

  private assertNoStream({ userId }: PairedRunnerRef): void {
    assertNoRefusal(this.streams.has(userId) ? new RunnerAlreadyConnected() : null);
  }

  // A write that fails is a warning: the API may be stopping, its database closed.
  private seen({ runnerId }: PairedRunnerRef): void {
    void this.runners.seen(runnerId, new Date()).catch((error: unknown) => {
      this.logger.warn(
        `Could not record when Runner ${runnerId} was seen: ${this.errors.messageOf(error)}`,
      );
    });
  }
}

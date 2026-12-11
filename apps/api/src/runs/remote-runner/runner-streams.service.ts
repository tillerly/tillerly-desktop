import { Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import {
  defer,
  finalize,
  interval,
  map,
  merge,
  type Observable,
  Subject,
  Subscription,
  takeUntil,
} from 'rxjs';
import { assertFound, assertNoRefusal } from '../../common/assert';
import { RunnerPresenceService } from '../../runners/runner-presence.service';
import type { PairedRunnerRef, RunnerAsk } from '../../runners/runners.interface';
import { RUNNER_KEEPALIVE } from './remote-runner.constants';
import {
  RUNNER_EVENTS,
  RUNNER_KEEPALIVE_MS,
} from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import {
  RunnerAlreadyConnected,
  RunnerAlreadyGreeted,
  RunnerNotConnected,
} from './remote-runner.errors';
import type { RunnerStream, RunnerStreamEvent } from './remote-runner.interface';
import type {
  RunnerCapability,
  RunnerPresence,
} from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.types';
import { RunnerAskEventsUtils } from './utils/runner-ask-events.utils';

// The open streams of the people's Runners (GET /api/runner/events), one per person (D175), kept
// alive by a comment until either side closes it: what the API writes to a Runner — a job of any tenant
// of its person, a cancel, what a tenant's page asks of it — goes on its person's stream once its hello
// is handled, and each stream whose hello is handled is told on `arrivals`.
@Injectable()
export class RunnerStreamsService implements OnModuleInit, OnModuleDestroy {
  // The open streams, by person.
  private readonly streams = new Map<string, RunnerStream>();
  private readonly subscriptions = new Subscription();
  // The streams whose hello was handled, as each arrives: what is sent again to a Runner back.
  private readonly arrivedStreams = new Subject<RunnerStream>();
  readonly arrivals: Observable<RunnerStream> = this.arrivedStreams.asObservable();

  constructor(
    private readonly presence: RunnerPresenceService,
    private readonly events: RunnerAskEventsUtils,
  ) {}

  onModuleInit(): void {
    this.subscriptions.add(this.presence.asks.subscribe((ask) => this.ask(ask)));
  }

  onModuleDestroy(): void {
    this.subscriptions.unsubscribe();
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
  // it can be handed jobs.
  greet(runner: PairedRunnerRef, capabilities: readonly RunnerCapability[]): RunnerStream {
    const stream = assertFound(this.streamOf(runner), () => new RunnerNotConnected());
    assertNoRefusal(stream.greeted ? new RunnerAlreadyGreeted() : null);
    stream.greeted = true;
    stream.capabilities = capabilities;
    return stream;
  }

  // Its hello is handled: its person's jobs are handed over — unless its stream closed meanwhile: a
  // Runner whose stream is gone is not connected.
  arrived(runner: PairedRunnerRef, stream: RunnerStream): void {
    if (this.streamOf(runner) === stream) {
      this.presence.arrived(runner);
      this.arrivedStreams.next(stream);
    }
  }

  // The person's Runner is gone before its stream closes (revoked, or replaced by a new pairing): no
  // tolerance period starts for a Runner that is not coming back. Its stream, to end once its runs
  // are ended.
  drop(userId: string): RunnerStream | null {
    const stream = this.streams.get(userId) ?? null;
    this.streams.delete(userId);
    if (stream) {
      this.presence.left(stream.runner);
    }
    return stream;
  }

  push(userId: string, event: RunnerStreamEvent): void {
    this.streams.get(userId)?.push(event);
  }

  greetedStreamOf(userId: string): RunnerStream | null {
    const stream = this.streams.get(userId);
    return stream?.greeted ? stream : null;
  }

  // A person's Runner said hello on its open stream: it can be handed cancels.
  presenceOf(userId: string): RunnerPresence {
    return this.greetedStreamOf(userId) ? 'connected' : 'away';
  }

  private connect(
    runner: PairedRunnerRef,
    closed: (userId: string) => void,
  ): Observable<RunnerStreamEvent> {
    this.assertNoStream(runner);
    const events = new Subject<RunnerStreamEvent>();
    const ended = new Subject<void>();
    const stream: RunnerStream = {
      runner,
      push: (event) => events.next(event),
      end: () => ended.next(),
      greeted: false,
      capabilities: [],
    };
    this.streams.set(runner.userId, stream);
    return merge(events, interval(RUNNER_KEEPALIVE_MS).pipe(map(() => RUNNER_KEEPALIVE))).pipe(
      takeUntil(ended),
      finalize(() => this.close(stream, closed)),
    );
  }

  // A person's stream closed: their Runner stopped, its stream dropped, it was revoked, or the API is
  // stopping (its dispatch then records nothing). A stream no longer the person's (dropped, or
  // replaced) closes alone.
  private close(stream: RunnerStream, closed: (userId: string) => void): void {
    const { userId } = stream.runner;
    if (this.streams.get(userId) !== stream) {
      return;
    }
    this.streams.delete(userId);
    this.presence.left(stream.runner);
    closed(userId);
  }

  // What a tenant's page asks of a person's Runner, with when it asked and the tenant that asked:
  // written on its stream once it said hello. One whose stream is gone meanwhile hears nothing,
  // and the page says it did not answer.
  private ask(ask: RunnerAsk): void {
    this.greetedStreamOf(ask.userId)?.push({
      type: RUNNER_EVENTS[ask.request],
      data: this.events.eventOf(ask),
    });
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
}

import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { assertFound } from '../common/assert';
import { OptionalUtils } from '../common/utils/optional.utils';
import { RunnerOutboxService } from '../control-plane/outbox/runner-outbox.service';
import type { PermissionVerdict } from '../harnesses/harnesses.interface';
import type { PermissionAnswer, PermissionAnswered } from '../protocol/policies/policies.types';
import {
  ANSWER_COVERS_EVERY_CALL,
  ANSWERED_VERDICTS,
  DESTINATION_UNANSWERED,
  KNOWN_VERDICTS,
  PERMISSION_KEPT,
  PERMISSION_NOT_ASKED,
  PERMISSION_STOPPED,
} from './permissions.constants';
import { PermissionSessionNotHeld } from './permissions.errors';
import type {
  PendingPermission,
  PermissionAsk,
  PermissionRun,
  PermissionSession,
  PermissionWait,
  PermissionWaiter,
} from './permissions.interface';
import type { KnownAnswer } from './permissions.types';
import { PermissionAsksUtils } from './utils/permission-asks.utils';

// The Permission requests of the sessions this Runner runs (D154), in memory, each forgotten when
// its session ends: what a session's member answered, kept for the rest of it — this session and always
// allow the same kind and target again, deny refuses it, once is the call's it answered —, and what
// waits for them. An ask its session already knows the answer of is decided at once; another is posted
// through the outbox (RUN_REPORTS.permissions: kept while the API is away), its target and detail
// redacted of the session's command secrets, and waits. One request by kind and target, as the API
// keeps them: the same kind and target asked again while it is pending waits on the same
// request, and once it is answered, a call of other arguments than the one its member was shown is
// decided again — this session, always and deny decide it, an answer once does not: it is asked anew
// (the security review of PO-b1). A wait ends when the member's answer arrives (permission-answered,
// sent again at every hello: an id unknown or settled already is ignored), when its session stops (a
// cancel, the Runner's stop), or when its own signal aborts (the harness's call closed, its timeout, the
// proxy's hold): the request then stays pending, and its answer applies to the next ask of its call.
@Injectable()
export class PermissionRequestsService {
  private readonly runs = new Map<string, PermissionRun>();

  // What an ask does, by what its session already knows of its kind and target.
  private readonly byKnown: Readonly<
    Record<
      KnownAnswer,
      (run: PermissionRun, ask: PermissionAsk, wait: PermissionWait) => Promise<PermissionVerdict>
    >
  > = {
    once: (run, ask) => Promise.resolve(this.spent(run, ask)),
    session: () => Promise.resolve(KNOWN_VERDICTS.session),
    always: () => Promise.resolve(KNOWN_VERDICTS.always),
    deny: () => Promise.resolve(KNOWN_VERDICTS.deny),
    none: (run, ask, wait) => this.waitFor(run, ask, wait),
  };

  // Whether a session asks at all: one of a control plane that takes no Permission request is
  // refused as before.
  private readonly byAsking: Readonly<
    Record<
      `${boolean}`,
      (run: PermissionRun, ask: PermissionAsk, wait: PermissionWait) => Promise<PermissionVerdict>
    >
  > = {
    true: (run, ask, wait) => this.byKnown[this.knownOf(run, ask)](run, ask, wait),
    false: () => Promise.resolve({ allowed: false, message: PERMISSION_NOT_ASKED }),
  };

  // What an answer is kept by: once, the call it answered (`callKeyOf`); the others, its kind and target.
  private readonly keptBy: Readonly<Record<PermissionAnswer, (ask: PermissionAsk) => string>> = {
    once: (ask) => this.asks.callKeyOf(ask),
    session: (ask) => this.asks.keyOf(ask),
    always: (ask) => this.asks.keyOf(ask),
    deny: (ask) => this.asks.keyOf(ask),
  };

  // What a waiting ask gets once its request is answered: the answer's verdict, when it covers every
  // call or is this call's; else it is decided again, as a new ask.
  private readonly afterAnswer: Readonly<
    Record<
      `${boolean}`,
      (
        run: PermissionRun,
        ask: PermissionAsk,
        wait: PermissionWait,
        answer: PermissionAnswer,
      ) => Promise<PermissionVerdict>
    >
  > = {
    true: (_run, _ask, _wait, answer) => Promise.resolve(ANSWERED_VERDICTS[answer]),
    false: (run, ask, wait) => this.byKnown[this.knownOf(run, ask)](run, ask, wait),
  };

  // Why an ask is left unanswered: its session stopped, else what its own wait says.
  private readonly unanswered: Readonly<Record<`${boolean}`, (wait: PermissionWait) => string>> = {
    true: () => PERMISSION_STOPPED,
    false: (wait) => wait.unanswered,
  };

  constructor(
    private readonly outbox: RunnerOutboxService,
    private readonly asks: PermissionAsksUtils,
    private readonly optional: OptionalUtils,
  ) {}

  // A session about to start its harness: its asks are taken from now on.
  open(session: PermissionSession): void {
    this.runs.set(session.runId, { session, remembered: new Map(), pending: new Map() });
  }

  // A session ended: what it waits for is denied, and everything it knew forgotten.
  close(runId: string): void {
    const run = this.runs.get(runId);
    this.runs.delete(runId);
    this.optional
      .listOf(run)
      .flatMap((ended) => Array.from(ended.pending.values()))
      .flatMap((pending) => Array.from(pending.waiters))
      .forEach((waiter) => waiter.stopped({ allowed: false, message: PERMISSION_STOPPED }));
  }

  sessionOf(runId: string): PermissionSession {
    return this.runOf(runId).session;
  }

  // A session's ask, until it is decided: at once by what the session knows, else by its member. One of
  // a session not held is refused (a rejection, never a throw: the proxy holds a connection on it).
  async ask(runId: string, ask: PermissionAsk, wait: PermissionWait): Promise<PermissionVerdict> {
    const run = this.runOf(runId);
    return this.byAsking[`${run.session.asks}`](
      run,
      this.asks.redactedOf(ask, run.session.redact),
      wait,
    );
  }

  // A destination the session's proxy would refuse, asked of its member while the proxy holds
  // the connection: `hold` aborts once it held it long enough, and the request stays pending.
  destination(runId: string, destination: string, hold: AbortSignal): Promise<PermissionVerdict> {
    return this.ask(
      runId,
      { kind: 'destination', target: destination, detail: null, exact: destination },
      { signal: hold, unanswered: DESTINATION_UNANSWERED },
    );
  }

  // The member's answer, from the stream: applied once — a request unknown, or settled already (an
  // answer sent again at a hello), is ignored.
  answered({ runId, requestId, answer }: PermissionAnswered): void {
    this.optional
      .listOf(this.runs.get(runId))
      .forEach((run) =>
        this.optional
          .listOf(Array.from(run.pending.values()).find((pending) => pending.id === requestId))
          .forEach((pending) => this.settle(run, pending, answer)),
      );
  }

  private runOf(runId: string): PermissionRun {
    return assertFound(this.runs.get(runId), () => new PermissionSessionNotHeld(runId));
  }

  // An answer for the session's kind and target first, else an answer once for this very call.
  private knownOf(run: PermissionRun, ask: PermissionAsk): KnownAnswer {
    return (
      run.remembered.get(this.asks.keyOf(ask)) ??
      run.remembered.get(this.asks.callKeyOf(ask)) ??
      'none'
    );
  }

  // An answer once nobody waited for (the proxy's hold over): allows this same call, and is spent.
  private spent(run: PermissionRun, ask: PermissionAsk): PermissionVerdict {
    run.remembered.delete(this.asks.callKeyOf(ask));
    return KNOWN_VERDICTS.once;
  }

  // The ask waits on the request pending for its kind and target, or a new one asked now.
  private waitFor(
    run: PermissionRun,
    ask: PermissionAsk,
    wait: PermissionWait,
  ): Promise<PermissionVerdict> {
    const key = this.asks.keyOf(ask);
    const pending = run.pending.get(key) ?? this.asked(run, ask, key);
    const signal = AbortSignal.any([run.session.stopping, wait.signal]);
    return new Promise<PermissionVerdict>((resolve) => {
      const end = (verdict: PermissionVerdict | Promise<PermissionVerdict>): void => {
        signal.removeEventListener('abort', aborted);
        pending.waiters.delete(waiter);
        resolve(verdict);
      };
      const waiter: PermissionWaiter = {
        exact: ask.exact,
        answered: (answer, answeredCall) =>
          end(
            this.afterAnswer[`${ANSWER_COVERS_EVERY_CALL[answer] || answeredCall === ask.exact}`](
              run,
              ask,
              wait,
              answer,
            ),
          ),
        stopped: (verdict) => end(verdict),
      };
      const aborted = (): void =>
        end({
          allowed: false,
          message: this.unanswered[`${run.session.stopping.aborted}`](wait),
        });
      pending.waiters.add(waiter);
      signal.addEventListener('abort', aborted, { once: true });
      this.optional.itemsWhen(signal.aborted, [aborted]).forEach((stop) => stop());
    });
  }

  // A request asked of the member: posted through the outbox, told in the run's log.
  private asked(run: PermissionRun, ask: PermissionAsk, key: string): PendingPermission {
    const pending: PendingPermission = { id: randomUUID(), ask, waiters: new Set() };
    run.pending.set(key, pending);
    this.outbox.push({
      runId: run.session.runId,
      message: {
        kind: 'permission',
        asked: { id: pending.id, kind: ask.kind, target: ask.target, detail: ask.detail },
      },
    });
    run.session.tell(this.asks.askedLineOf(ask));
    return pending;
  }

  // The member answered a request pending: kept for the session as PERMISSION_KEPT says — an answer
  // once only when no ask of the call it answered waits for it —, told in the run's log, and given to
  // every ask waiting for it, which it decides or has decided again.
  private settle(run: PermissionRun, pending: PendingPermission, answer: PermissionAnswer): void {
    const waiting = Array.from(pending.waiters);
    run.pending.delete(this.asks.keyOf(pending.ask));
    this.optional
      .itemsWhen(
        PERMISSION_KEPT[answer](waiting.some((waiter) => waiter.exact === pending.ask.exact)),
        [answer],
      )
      .forEach((kept) => run.remembered.set(this.keptBy[kept](pending.ask), kept));
    run.session.tell(this.asks.answeredLineOf(pending.ask, answer));
    waiting.forEach((waiter) => waiter.answered(answer, pending.ask.exact));
  }
}

import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { BehaviorSubject, type Observable, Subject } from 'rxjs';
import { assertFound, assertNoRefusal } from '../common/assert';
import { MINUTE_MS } from '../common/common.constants';
import { JsonFileService } from '../common/json-file.service';
import { OptionalUtils } from '../common/utils/optional.utils';
import { RUNNER_CONFIG } from '../config/config.constants';
import type { RunnerConfig } from '../config/config.interface';
import { RunnerCredentialsUtils } from '../control-plane/utils/runner-credentials.utils';
import { MachineKeyService } from './machine-key.service';
import {
  ConfirmationNotAnswered,
  ConfirmationNotAsked,
  ConfirmationNotFound,
  ConfirmationNotPaired,
  ConfirmationStopped,
} from './confirmations.errors';
import type {
  ConfirmationDecision,
  ConfirmationRequest,
  ConfirmationWay,
  MachineGrants,
  PendingConfirmation,
} from './confirmations.interface';
import type { ConfirmationsFile } from './confirmations.types';
import type {
  ConfirmationAnswer,
  ConfirmationAsked,
  ConfirmationLine,
  ConfirmedLine,
} from '../protocol/control/control.types';
import { confirmationsFileSchema } from './confirmations.validators';
import { ConfirmationLinesUtils } from './utils/confirmation-lines.utils';

// The Machine confirmations (D160): the Runner runs outside the sandbox only what its machine
// confirmed, whatever a job names. Before a job's harness starts, its lines not confirmed are asked of
// the Runner app watching the control socket — the session waiting within its timeout —, or
// refused at once with no app to ask. What is confirmed is kept in <dataDir>/runner/confirmations.json
// under the pairing, written by this Runner only (the app's answers reach it on the socket); nothing
// of a refusal is kept, so a line refused is asked again at the next job.
@Injectable()
export class MachineConfirmationsService {
  // The jobs waiting for their machine's answer, in the order they asked.
  readonly asking = new BehaviorSubject<ConfirmationAsked[]>([]);
  // Each change of the lines confirmed: one added, one removed.
  private readonly confirmedChanges = new Subject<void>();
  private readonly pending = new Map<string, PendingConfirmation>();
  // Whether a Runner app watches the control socket now, which ControlServer tells.
  private watched = false;
  // The writes of the file, one after the other: two jobs confirmed at once both kept.
  private writing: Promise<void> = Promise.resolve();

  // How a job's lines are answered: the first way that holds — nothing to ask, or a Runner app to ask
  // —, else refused at once.
  private readonly ways: readonly ConfirmationWay[] = [
    {
      holds: ({ unconfirmed }) => unconfirmed.length === 0,
      answer: () => Promise.resolve({ confirmed: true, asked: false, waitedMs: 0 }),
    },
    {
      holds: ({ watched }) => watched,
      answer: (request, unconfirmed) => this.ask(request, unconfirmed),
    },
  ];
  private readonly refusedAtOnce: ConfirmationWay = {
    holds: () => true,
    answer: () => Promise.resolve({ confirmed: false, asked: false, waitedMs: 0 }),
  };

  constructor(
    @Inject(RUNNER_CONFIG) private readonly config: RunnerConfig,
    private readonly files: JsonFileService,
    private readonly credentials: RunnerCredentialsUtils,
    private readonly lines: ConfirmationLinesUtils,
    private readonly optional: OptionalUtils,
    private readonly machineKey: MachineKeyService,
  ) {}

  get confirmedChanged(): Observable<void> {
    return this.confirmedChanges.asObservable();
  }

  // The lines this machine confirmed under its pairing now.
  confirmed(): ConfirmedLine[] {
    return this.lines.confirmedIn(
      this.files.read(this.config.confirmationsPath, confirmationsFileSchema),
      this.pairing(),
    );
  }

  // Whether a Runner app watches now. With none left, the jobs waiting are answered as a job with no
  // app to ask: refused at once, their log saying how to have them confirmed — never left waiting
  // for an answer nobody can give.
  watching(watched: boolean): void {
    this.watched = watched;
    if (watched) {
      return;
    }
    Array.from(this.pending.values()).forEach((job) => job.settle(false, false));
  }

  // What a job may run outside the sandbox, once its machine answered for the lines it has not
  // confirmed: a command refused stays in the sandbox, told in the run's log; a command secret refused
  // ends the run before its harness.
  async grantsOf(request: ConfirmationRequest): Promise<MachineGrants> {
    const unconfirmed = this.lines.unconfirmedOf(request.grants, this.confirmed());
    const way =
      this.ways.find((candidate) => candidate.holds({ unconfirmed, watched: this.watched })) ??
      this.refusedAtOnce;
    const decision = await way.answer(request, unconfirmed);
    await Promise.all(
      this.optional
        .itemsWhen(decision.confirmed && unconfirmed.length > 0, [unconfirmed])
        .map((lines) => this.keep(lines)),
    );
    // Read again once answered, never from before the wait: a line removed from Confirmed on this
    // machine meanwhile is not let out, and a command secret removed ends the run as one refused.
    const kept: ConfirmationLine[] = this.confirmed();
    const refused = this.lines.unconfirmedOf(request.grants, kept);
    assertNoRefusal(this.lines.secretRefusalOf(refused, this.config.edition));
    refused.forEach((line) =>
      request.tell(this.lines.refusedNoticeOf(line.command, decision.asked, this.config.edition)),
    );
    return { grants: this.lines.keptOf(request.grants, kept), waitedMs: decision.waitedMs };
  }

  // The Runner app's answer to a job waiting for it.
  answer({ id, confirmed }: ConfirmationAnswer): void {
    assertFound(this.pending.get(id), () => new ConfirmationNotAsked(id)).settle(confirmed, true);
  }

  // A line confirmed from a terminal (tillerly-runner policy confirm): kept as the app's are.
  async confirm(line: ConfirmationLine): Promise<void> {
    assertFound(this.pairing(), () => new ConfirmationNotPaired());
    await this.keep([line]);
  }

  // A line removed from the confirmed commands: asked again at the next job that needs it.
  async forget(id: string): Promise<void> {
    assertFound(
      this.confirmed().find((line) => line.id === id),
      () => new ConfirmationNotFound(id),
    );
    await this.write((confirmed, pairing) => this.lines.without(confirmed, pairing, id));
  }

  // The job's lines asked of the Runner app, until it answers, the session is stopped, or its timeout
  // passes.
  private ask(
    request: ConfirmationRequest,
    unconfirmed: readonly ConfirmationLine[],
  ): Promise<ConfirmationDecision> {
    request.signal.throwIfAborted();
    const started = Date.now();
    const asked: ConfirmationAsked = {
      id: randomUUID(),
      runId: request.runId,
      tickets: request.tickets,
      lines: Array.from(unconfirmed),
      askedAt: new Date(started).toISOString(),
      reason: request.reason,
    };
    return new Promise<ConfirmationDecision>((resolve, reject) => {
      const end = (settle: () => void): void => {
        clearTimeout(timer);
        request.signal.removeEventListener('abort', stopped);
        this.pending.delete(asked.id);
        this.asking.next(this.asking.value.filter((job) => job.id !== asked.id));
        settle();
      };
      const stopped = (): void => end(() => reject(new ConfirmationStopped()));
      const timer = setTimeout(
        () =>
          end(() => reject(new ConfirmationNotAnswered(Math.round(request.timeoutMs / MINUTE_MS)))),
        request.timeoutMs,
      );
      request.signal.addEventListener('abort', stopped, { once: true });
      this.pending.set(asked.id, {
        settle: (confirmed, asked) =>
          end(() => resolve({ confirmed, asked, waitedMs: Date.now() - started })),
      });
      this.asking.next(this.asking.value.concat(asked));
    });
  }

  private keep(lines: readonly ConfirmationLine[]): Promise<void> {
    return this.write((confirmed, pairing) =>
      this.lines.withConfirmed(confirmed, pairing, lines, new Date(), randomUUID),
    );
  }

  // The file rewritten from the lines it keeps now, after the writes before it; told once written.
  private write(
    change: (confirmed: ConfirmedLine[], pairing: string) => ConfirmationsFile,
  ): Promise<void> {
    const written = this.writing.then(async () => {
      const pairing = assertFound(this.pairing(), () => new ConfirmationNotPaired());
      await this.files.write(this.config.confirmationsPath, change(this.confirmed(), pairing));
      this.confirmedChanges.next();
    });
    this.writing = written.catch(() => undefined);
    return written;
  }

  private pairing(): string | null {
    const credentials = this.credentials.read();
    return credentials && this.lines.pairingOf(credentials, this.machineKey.read());
  }
}

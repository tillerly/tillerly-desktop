import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import {
  BehaviorSubject,
  combineLatest,
  distinctUntilChanged,
  filter,
  map,
  type Subscription,
} from 'rxjs';
import { assertNoRefusal } from '../../common/assert';
import { ErrorUtils } from '../../common/utils/error.utils';
import { OptionalUtils } from '../../common/utils/optional.utils';
import { AppSettingsService } from '../app-settings.service';
import { RunnerSocket } from '../control-socket/runner-socket.port';
import { ControlPlaneForwarder } from '../dashboard/control-plane-forwarder.service';
import { Desktop } from '../desktop/desktop.port';
import { SignInTokenService } from '../sign-in/sign-in-token.service';
import { AppWordsUtils } from '../utils/app-words.utils';
import { APPROVAL_ROUTE, JSON_CONTENT_TYPE, PHASE_AFTER, UNANSWERED } from './approval.constants';
import type { ApprovalAnswer, ApprovalBody, ApprovalDetails } from './approval.interface';
import type { ApprovalOutcome, ApprovalPhase } from './approval.types';
import { ApprovalRulesUtils } from './utils/approval-rules.utils';

// The pairing approved by the application itself (D175, D180): once the person is signed in and
// this machine's Runner shows a code on its control socket, the main process approves it —
// PUT /api/runners/mine { code } with the sign-in's bearer, no click, the Runner's token and the sign-in
// kept apart. Another machine of theirs paired (409 RUNNER_ON_ANOTHER_MACHINE), a native dialog asks
// whether its sessions move here: yes sends replace: true; no leaves this machine with no Runner, This
// machine offering Try again. With this machine's own API no other machine can be paired (D205): the
// pairing it lost is replaced at once, nothing asked. Not signed in, the approval waits. Each code is
// approved once, until Try again.
@Injectable()
export class AppApprovalService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger('RunnerApp');
  readonly phase = new BehaviorSubject<ApprovalPhase>('waiting');
  // What This machine says of the last approval: the other machine the person kept their sessions
  // on, the control plane's reason for a refusal.
  readonly details = new BehaviorSubject<ApprovalDetails>({ otherMachine: null, reason: null });
  private subscription: Subscription | null = null;
  // The code this machine's Runner shows, the last one approved: Try again approves it again.
  private code: string | null = null;

  // What each outcome of a request does next: the 409's question asked, else nothing more.
  private readonly next: Readonly<
    Record<ApprovalOutcome, (code: string, answer: ApprovalAnswer) => Promise<void>>
  > = {
    approved: () => Promise.resolve(),
    another_machine: (code, answer) => this.askToMove(code, answer),
    refused: (_code, answer) => {
      this.logger.warn(`The control plane refused this machine's pairing (${answer.status})`);
      this.details.next({ otherMachine: null, reason: this.rules.reasonOf(answer) });
      return Promise.resolve();
    },
  };

  // The person's answer to the question: their sessions moved here, or this machine left with none.
  private readonly answers: Readonly<Record<`${boolean}`, (code: string) => Promise<void>>> = {
    true: (code) => this.approve(code, this.replacing(code)),
    false: () => Promise.resolve(this.move('declined')),
  };

  // What a code is approved with first: on this machine's API, in place of the pairing it had.
  private readonly firsts: Readonly<Record<`${boolean}`, (code: string) => ApprovalBody>> = {
    true: (code) => this.replacing(code),
    false: (code) => ({ code }),
  };

  constructor(
    private readonly socket: RunnerSocket,
    private readonly tokens: SignInTokenService,
    private readonly forwarder: ControlPlaneForwarder,
    private readonly desktop: Desktop,
    private readonly rules: ApprovalRulesUtils,
    private readonly words: AppWordsUtils,
    private readonly errors: ErrorUtils,
    private readonly optional: OptionalUtils,
    private readonly settings: AppSettingsService,
  ) {}

  // A code shown while signed in, approved once: a new code, or a sign-in after it — the person signed
  // in again once the control plane ended theirs — approves it.
  onApplicationBootstrap(): void {
    this.subscription = combineLatest([
      this.socket.status.pipe(map((status) => status?.pairing?.code ?? null)),
      this.tokens.signedIn,
    ])
      .pipe(
        distinctUntilChanged((a, b) => a[0] === b[0] && a[1] === b[1]),
        filter(([code, signedIn]) => code !== null && signedIn),
        map(([code]) => code ?? ''),
      )
      .subscribe((code) => this.background(this.approve(code, this.first(code))));
  }

  onApplicationShutdown(): void {
    this.subscription?.unsubscribe();
  }

  // Try again (This machine, after a No): the code last shown approved again, the question asked again.
  async again(): Promise<void> {
    await Promise.all(
      this.optional.listOf(this.code).map((code) => this.approve(code, this.first(code))),
    );
  }

  private async approve(code: string, body: ApprovalBody): Promise<void> {
    this.code = code;
    this.move('approving');
    const answer = await this.sent(body);
    const outcome = this.rules.outcomeOf(answer);
    this.move(PHASE_AFTER[outcome]);
    await this.next[outcome](code, answer);
  }

  private async askToMove(code: string, answer: ApprovalAnswer): Promise<void> {
    const another = this.rules.anotherMachineOf(answer);
    this.details.next({ otherMachine: another?.machine ?? null, reason: null });
    const moved = await this.desktop.ask(this.words.anotherMachineQuestion(another));
    await this.answers[`${moved}`](code);
  }

  // The approval sent with the sign-in's bearer, as the dashboard's requests are; a control plane out of
  // reach answers nothing, read as a refusal.
  private async sent(body: ApprovalBody): Promise<ApprovalAnswer> {
    try {
      const response = await this.forwarder.forward({
        method: APPROVAL_ROUTE.method,
        path: APPROVAL_ROUTE.path,
        headers: new Headers({ 'content-type': JSON_CONTENT_TYPE }),
        body: new TextEncoder().encode(JSON.stringify(body)).buffer,
      });
      return { status: response.status, text: await response.text() };
    } catch (error) {
      this.logger.warn(
        `The control plane did not answer the pairing: ${this.errors.messageOf(error)}`,
      );
      return UNANSWERED;
    }
  }

  // A phase follows another only as the state machine says (APPROVAL_TRANSITIONS).
  private move(to: ApprovalPhase): void {
    assertNoRefusal(this.rules.transitionRefusalOf(this.phase.value, to));
    this.phase.next(to);
  }

  private first(code: string): ApprovalBody {
    return this.firsts[`${this.settings.thisMachine()}`](code);
  }

  private replacing(code: string): ApprovalBody {
    return { code, replace: true };
  }

  private background(task: Promise<void>): void {
    task.catch((error: unknown) => this.logger.error(this.errors.messageOf(error)));
  }
}

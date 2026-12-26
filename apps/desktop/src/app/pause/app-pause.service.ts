import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { BehaviorSubject, distinctUntilChanged, filter, map, merge, type Subscription } from 'rxjs';
import type { PauseBody, SessionsChoice } from '@tillerly/contracts/runs/pause/pause.types';
import { CoalesceUtils } from '../../common/utils/coalesce.utils';
import { ErrorUtils } from '../../common/utils/error.utils';
import { AppSettingsService } from '../app-settings.service';
import { JSON_CONTENT_TYPE } from '../approval/approval.constants';
import { RunnerSocket } from '../control-socket/runner-socket.port';
import { ControlPlaneForwarder } from '../dashboard/control-plane-forwarder.service';
import type { ForwardedRoute } from '../dashboard/dashboard.interface';
import { RunnerCommandsService } from '../runner-commands.service';
import { SignInTokenService } from '../sign-in/sign-in-token.service';
import { AppWordsUtils } from '../utils/app-words.utils';
import { MACHINE_ROUTE, PAUSE_ROUTE } from './pause.constants';
import { PauseAnswersUtils } from './utils/pause-answers.utils';

// Whether the person's sessions are paused, for the tray, and the tray's choice (D204). The pause is
// the API's, read with the desktop sign-in: once the person is signed in, as soon as the tray or the
// dashboard's window changed it, and each time the Runner comes or goes — never on a timer, which would
// count as the sign-in used and keep one nobody uses from ending. Not known while nobody is signed in;
// a read the API did not answer keeps what was known.
@Injectable()
export class AppPauseService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger('RunnerApp');
  readonly paused = new BehaviorSubject<boolean | null>(null);
  private subscription: Subscription | null = null;
  private readonly refresh: () => Promise<void>;

  // What is read, by whether there is somebody to read it for.
  private readonly reads: Readonly<Record<`${boolean}`, () => Promise<boolean | null>>> = {
    true: async () => (await this.asked(MACHINE_ROUTE, null)) ?? this.paused.value,
    false: () => Promise.resolve(null),
  };

  constructor(
    private readonly tokens: SignInTokenService,
    private readonly settings: AppSettingsService,
    private readonly socket: RunnerSocket,
    private readonly forwarder: ControlPlaneForwarder,
    private readonly commands: RunnerCommandsService,
    private readonly answers: PauseAnswersUtils,
    private readonly words: AppWordsUtils,
    private readonly errors: ErrorUtils,
    coalesce: CoalesceUtils,
  ) {
    this.refresh = coalesce.coalesced(() => this.read());
  }

  onApplicationBootstrap(): void {
    this.subscription = merge(
      this.tokens.signedIn,
      this.settings.controlPlane,
      this.socket.status.pipe(
        map((status) => status?.connection ?? null),
        distinctUntilChanged(),
      ),
      this.forwarder.answered.pipe(filter((answer) => this.answers.changesThePause(answer))),
    ).subscribe(() => void this.refresh());
  }

  onApplicationShutdown(): void {
    this.subscription?.unsubscribe();
  }

  // Pause, Resume or Stop now: whether the API took it, its failure kept for the window.
  async choose(sessions: SessionsChoice): Promise<boolean> {
    const paused = await this.asked(PAUSE_ROUTE, { sessions });
    return this.commands.keepOutcome(
      { ok: paused !== null, said: this.words.t('pause.notTaken') },
      null,
    );
  }

  private async read(): Promise<void> {
    const known = this.tokens.token() !== null && this.settings.controlPlane.value !== null;
    this.paused.next(await this.reads[`${known}`]());
  }

  // Sent with the sign-in's bearer, as the dashboard's requests are; null when the API refused it, or
  // did not answer.
  private async asked({ method, path }: ForwardedRoute, body: PauseBody | null) {
    try {
      const answer = await this.forwarder.forward({
        method,
        path,
        headers: new Headers({ 'content-type': JSON_CONTENT_TYPE }),
        body: new TextEncoder().encode(JSON.stringify(body)).buffer,
      });
      return this.answers.pausedOf(answer.status, await answer.text());
    } catch (error) {
      this.logger.warn(`The pause was not read: ${this.errors.messageOf(error)}`);
      return null;
    }
  }
}

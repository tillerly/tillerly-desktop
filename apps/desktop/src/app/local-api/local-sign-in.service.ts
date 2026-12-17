import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { hostname } from 'node:os';
import {
  BehaviorSubject,
  combineLatest,
  distinctUntilChanged,
  exhaustMap,
  filter,
  from,
  map,
  type Subscription,
} from 'rxjs';
import { assertFound, assertNoRefusal } from '../../common/assert';
import { ErrorUtils } from '../../common/utils/error.utils';
import { JsonUtils } from '../../common/utils/json.utils';
import { RUNNER_CONFIG } from '../../config/config.constants';
import type { RunnerConfig } from '../../config/config.interface';
import {
  DESKTOP_CLIENT_PREFIX,
  DESKTOP_HEADERS,
} from '@tillerly/contracts/sign-ins/sign-ins.constants';
import type { DesktopStart, DesktopStartPhase } from '../../bridge/bridge.types';
import { AppSettingsService } from '../app-settings.service';
import { AppNetwork } from '../dashboard/app-network.port';
import { LOCAL_SIGN_IN_ROUTE } from '../dashboard/dashboard.constants';
import { ControlPlaneNotNamed } from '../runner-app.errors';
import { Desktop } from '../desktop/desktop.port';
import { SignInTokenService } from '../sign-in/sign-in-token.service';
import { LocalSecretMissing } from './local-api.errors';
import type { LocalSignIn } from './local-api.interface';
import type { LocalSignInBody } from '@tillerly/contracts/sign-ins/local/local-sign-ins.types';
import type { LocalSignInPhase } from './local-api.types';
import { errorAnswerSchema } from '@tillerly/contracts/common/common.validators';
import { LocalApiService } from './local-api.service';
import { LocalSecretStore } from './local-secret.port';
import { LocalApiRulesUtils } from './utils/local-api-rules.utils';

// The sign-in with no password on this machine (D185), a state machine (SIGN_IN_MOVES): waiting →
// signing_in → signed_in | refused. Whenever
// this machine's API is ready and the main process holds no token — at the start, after a 401, after a
// sign-out —, it reads the local secret from the keychain, presents it at POST /api/sign-ins/local,
// keeps the desktop sign-in's token it is answered in safeStorage (SignInTokenService) as every desktop
// sign-in, and loads the dashboard's window again, signed in. A refusal keeps its first line — the
// status and the API's code, never the secret — and waits for Try again. What the dashboard's window is
// told of the start (`shown`): the API ready, by where the sign-in is (READY_SHOWN_AS) — starting while
// it signs in, the refusal a screen of its own.
@Injectable()
export class LocalSignInService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger('RunnerApp');
  private readonly subscriptions: Subscription[] = [];
  readonly state = new BehaviorSubject<LocalSignIn>({ phase: 'waiting', refusal: null });
  readonly shown: BehaviorSubject<DesktopStart>;

  // Try again, by what the window shows: the sign-in asked again once it was refused; else the API's
  // service started again — which only a failed start takes (LocalApiService.tryAgain).
  private readonly againOf: Readonly<Record<DesktopStartPhase, () => Promise<void>>> = {
    reading: () => this.starts.tryAgain(),
    installing: () => this.starts.tryAgain(),
    starting: () => this.starts.tryAgain(),
    ready: () => this.starts.tryAgain(),
    failed: () => this.starts.tryAgain(),
    sign_in_refused: () => this.signInOrSay(),
    waiting_keychain: () => this.starts.tryAgain(),
  };

  constructor(
    private readonly starts: LocalApiService,
    private readonly tokens: SignInTokenService,
    private readonly settings: AppSettingsService,
    private readonly secrets: LocalSecretStore,
    private readonly network: AppNetwork,
    private readonly desktop: Desktop,
    private readonly rules: LocalApiRulesUtils,
    private readonly json: JsonUtils,
    private readonly errors: ErrorUtils,
    @Inject(RUNNER_CONFIG) private readonly config: RunnerConfig,
  ) {
    this.shown = new BehaviorSubject(
      this.rules.shownOf(starts.state.value, { thisMachine: false, signIn: this.state.value }),
    );
  }

  onApplicationBootstrap(): void {
    this.subscriptions.push(
      combineLatest([this.starts.state, this.state])
        .pipe(
          map(([start, signIn]) =>
            this.rules.shownOf(start, { thisMachine: this.settings.thisMachine(), signIn }),
          ),
          distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
        )
        .subscribe((start) => this.shown.next(start)),
      // A token kept by an earlier start: signed in already. A token forgotten once signed in — a 401,
      // a sign-out —: the sign-in waits again.
      this.tokens.signedIn
        .pipe(filter((signedIn) => signedIn && this.state.value.phase === 'waiting'))
        .subscribe(() => this.move('signed_in', null)),
      this.tokens.signedIn
        .pipe(filter((signedIn) => !signedIn && this.state.value.phase === 'signed_in'))
        .subscribe(() => this.move('waiting', null)),
      // Once each time a sign-in becomes needed — this machine's API ready, no token held, nothing
      // under way nor refused —: a read that says the same asks nothing again.
      combineLatest([this.starts.state, this.tokens.signedIn, this.state])
        .pipe(
          map(
            ([start, signedIn, signIn]) =>
              this.settings.thisMachine() &&
              start.phase === 'ready' &&
              !signedIn &&
              signIn.phase === 'waiting',
          ),
          distinctUntilChanged(),
          filter((needed) => needed),
          exhaustMap(() => from(this.signInOrSay())),
        )
        .subscribe(),
    );
  }

  onApplicationShutdown(): void {
    this.subscriptions.forEach((subscription) => subscription.unsubscribe());
  }

  // Try again, from the window.
  tryAgain(): Promise<void> {
    return this.againOf[this.shown.value.phase]();
  }

  async signIn(): Promise<void> {
    const url = assertFound(this.settings.controlPlane.value, () => new ControlPlaneNotNamed());
    assertNoRefusal(this.rules.secretRefusalOf(this.settings.thisMachine(), url));
    const body: LocalSignInBody = {
      secret: assertFound(this.secrets.read(), () => new LocalSecretMissing()),
    };
    const answer = await this.network.send(
      new Request(`${url}${LOCAL_SIGN_IN_ROUTE}`, {
        method: 'POST',
        headers: [
          ['content-type', 'application/json'],
          [DESKTOP_HEADERS.client, `${DESKTOP_CLIENT_PREFIX}${this.config.version}`],
          [DESKTOP_HEADERS.deviceName, hostname()],
        ],
        body: JSON.stringify(body),
        credentials: 'omit',
        redirect: 'manual',
      }),
    );
    const token = answer.headers.get(DESKTOP_HEADERS.signInToken);
    const refused = this.json.parseText({ text: await answer.text(), schema: errorAnswerSchema });
    assertNoRefusal(
      this.rules.refusalOf({ status: answer.status, token, code: refused?.code ?? null }),
    );
    await this.tokens.keep({ token: token ?? '', controlPlane: url });
    this.desktop.reloadDashboard('/');
  }

  // A sign-in asked: signing in, then signed in, or refused with its first line — logged, never thrown.
  private async signInOrSay(): Promise<void> {
    this.move('signing_in', null);
    await this.signIn().then(
      () => this.move('signed_in', null),
      (error: unknown) => {
        const line = this.errors.messageOf(error);
        this.logger.warn(`The local sign-in failed: ${line}`);
        this.move('refused', line);
      },
    );
  }

  private move(phase: LocalSignInPhase, refusal: string | null): void {
    this.rules.assertSignInMove(this.state.value.phase, phase);
    this.state.next({ phase, refusal });
  }
}

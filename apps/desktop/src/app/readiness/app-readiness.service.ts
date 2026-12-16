import {
  Inject,
  Injectable,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { BehaviorSubject, combineLatest, distinctUntilChanged, map, type Subscription } from 'rxjs';
import { AppSettingsService } from '../app-settings.service';
import { RunnerSocket } from '../control-socket/runner-socket.port';
import { LocalApiService } from '../local-api/local-api.service';
import { RunnerCommandsService } from '../runner-commands.service';
import { APP_OPTIONS } from '../runner-app.constants';
import type { AppOptions } from '../runner-app.types';
import { SignInTokenService } from '../sign-in/sign-in-token.service';
import { REPAIR_AFTER_MS, SILENCE_COUNTED } from './readiness.constants';
import type { Readiness, ReadinessStep, Standing } from './readiness.types';
import { ReadinessRulesUtils } from './utils/readiness-rules.utils';

// Whether this machine can run sessions (D205), where the control plane is its own API: its Runner is a
// part of Tillerly, so one that stays silent is a failure, never a choice. Silent for REPAIR_AFTER_MS, it
// is to be repaired — AppRepairService does it —; silent as long again, the failure is said until it
// answers or Try again. What is not the Runner's failure is not counted: the API away, nobody signed
// in, a command that stops it a moment, sessions running.
@Injectable()
export class AppReadinessService implements OnApplicationBootstrap, OnApplicationShutdown {
  readonly phase = new BehaviorSubject<Readiness>('getting_ready');
  private readonly after: number;
  private standing: Standing = 'held';
  private timer: NodeJS.Timeout | null = null;
  private subscription: Subscription | null = null;

  // What each standing does, beside the count of the silence it starts or stops.
  private readonly standings: Readonly<Record<Standing, () => void>> = {
    answering: () => this.move('answered'),
    silent: () => this.move('silent'),
    held: () => undefined,
  };

  constructor(
    private readonly socket: RunnerSocket,
    private readonly commands: RunnerCommandsService,
    private readonly tokens: SignInTokenService,
    private readonly starts: LocalApiService,
    private readonly settings: AppSettingsService,
    private readonly rules: ReadinessRulesUtils,
    @Inject(APP_OPTIONS) options: AppOptions,
  ) {
    this.after = options.repairAfterMs ?? REPAIR_AFTER_MS;
  }

  onApplicationBootstrap(): void {
    this.subscription = combineLatest([
      this.socket.status,
      this.commands.busy,
      this.tokens.signedIn,
      this.starts.state,
      this.settings.controlPlane,
    ])
      .pipe(
        map(([status, busy, signedIn, start]) =>
          this.rules.standingOf({
            here: this.settings.thisMachine(),
            apiReady: start.phase === 'ready',
            signedIn,
            status,
            busy,
          }),
        ),
        distinctUntilChanged(),
      )
      .subscribe((standing) => {
        this.standing = standing;
        this.standings[standing]();
        this.count();
      });
  }

  onApplicationShutdown(): void {
    clearTimeout(this.timer ?? undefined);
    this.subscription?.unsubscribe();
  }

  // Try again: repaired once more. Only a failure is.
  tryAgain(): void {
    this.move('try_again');
    this.count();
  }

  // The silence counted from now, while there is one to count.
  private count(): void {
    clearTimeout(this.timer ?? undefined);
    const counted = this.standing === 'silent' && SILENCE_COUNTED[this.phase.value];
    this.timer = counted ? setTimeout(() => this.late(), this.after) : null;
  }

  private late(): void {
    this.move('late');
    this.count();
  }

  private move(step: ReadinessStep): void {
    this.phase.next(this.rules.nextOf(this.phase.value, step));
  }
}

import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { join, relative } from 'node:path';
import { BehaviorSubject } from 'rxjs';
import { assertFound, assertNoRefusal } from '../../common/assert';
import { CoalesceUtils } from '../../common/utils/coalesce.utils';
import { ErrorUtils } from '../../common/utils/error.utils';
import { OptionalUtils } from '../../common/utils/optional.utils';
import { PathContainmentUtils } from '../../common/utils/path-containment.utils';
import { RUNNER_CONFIG } from '../../config/config.constants';
import type { RunnerConfig } from '../../config/config.interface';
import {
  DESKTOP_CLIENT_PREFIX,
  DESKTOP_HEADERS,
} from '@tillerly/contracts/sign-ins/sign-ins.constants';

import { BACKUPS_FOLDER } from '../../service/api/api-service.constants';
import type { ApiServiceReport, ApiStep } from '../../service/api/api-service.types';
import { AppSettingsService } from '../app-settings.service';
import { AppNetwork } from '../dashboard/app-network.port';
import { Desktop } from '../desktop/desktop.port';
import { ServiceCommands } from '../service-commands/service-commands.port';
import { APP_OPTIONS } from '../runner-app.constants';
import type { AppOptions } from '../runner-app.types';
import {
  API_HEALTH_PATH,
  HEALTHY_STATUS,
  LOCAL_API_READ_EVERY_MS,
  SHOW_COPY,
  TRY_AGAIN,
} from './local-api.constants';
import { NoCopyKept } from './local-api.errors';
import type { LocalApiStart, RefusedStep } from './local-api.interface';
import type { LocalApiPhase, LocalApiStep } from './local-api.types';
import { LocalApiRulesUtils } from './utils/local-api-rules.utils';

// This machine's API (D184), which Tillerly Desktop starts on by default: its service read by the
// application itself (D200), installed when the application is and it is not (or stopped),
// restarted once when it started the API on another version, used
// once the API answers on the loopback — never while a failed start is named —, and its start told to
// the dashboard's window, its gate. A state machine (LOCAL_API_MOVES): reading → [installing] → starting
// → ready | failed, Try again failed → starting. One read at a time (coalesced), the next after the
// phase's own wait. An application signed in to another control plane says ready at once and reads
// nothing.
@Injectable()
export class LocalApiService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger('RunnerApp');
  readonly state: BehaviorSubject<LocalApiStart>;
  private timer: NodeJS.Timeout | null = null;
  private stopped = false;
  private readonly read: () => Promise<void>;
  // The steps asked at this start: install and restart are each asked once.
  private readonly taken = new Set<LocalApiStep>();
  // The step the service refused, what a failed start says and Try again asks; null when it was taken, and
  // once the API is ready.
  private refused: RefusedStep | null = null;
  // Try again's command on its way.
  private retrying = false;

  // What follows a read, by its step: the command it asks of the service, or the URL used.
  private readonly steps: Readonly<
    Record<LocalApiStep, (url: string | null) => Promise<void> | void>
  > = {
    install: () => this.ask('install'),
    restart: () => this.ask('restart'),
    wait: () => undefined,
    keychain: () => undefined,
    ready: (url) => this.ready(url ?? ''),
    failed: () => undefined,
  };

  // Whether the application drives this machine's API: it reads it; else its start is said ready.
  private readonly starts: Readonly<Record<`${boolean}`, () => void>> = {
    true: () => this.schedule(0),
    false: () => this.move('ready', null),
  };

  constructor(
    private readonly services: ServiceCommands,
    private readonly network: AppNetwork,
    private readonly settings: AppSettingsService,
    private readonly desktop: Desktop,
    private readonly rules: LocalApiRulesUtils,
    private readonly errors: ErrorUtils,
    private readonly paths: PathContainmentUtils,
    private readonly optional: OptionalUtils,
    @Inject(APP_OPTIONS) private readonly options: AppOptions,
    @Inject(RUNNER_CONFIG) private readonly config: RunnerConfig,
    coalesce: CoalesceUtils,
  ) {
    // One read at a time: Try again asked while one runs reads once more after it.
    this.read = coalesce.coalesced(() => this.tick());
    this.state = new BehaviorSubject<LocalApiStart>({
      phase: 'reading',
      failure: null,
      version: config.version,
    });
  }

  onApplicationBootstrap(): void {
    this.starts[`${this.settings.thisMachine()}`]();
  }

  onApplicationShutdown(): void {
    this.stopped = true;
    clearTimeout(this.timer ?? undefined);
  }

  // Try again: the service started again, which puts back the copy taken before the
  // migration that failed and migrates again; or the step the service refused, asked again. Only a
  // failed start is tried again.
  async tryAgain(): Promise<void> {
    assertNoRefusal(this.rules.unlessFailed(this.state.value.phase, TRY_AGAIN));
    this.move('starting', null);
    this.retrying = true;
    await this.ask(this.refused?.step ?? 'start').finally(() => {
      this.retrying = false;
    });
    await this.read();
  }

  // Show the copy: the copy the failed start names, in the system's file manager — only a folder
  // under the application's backups (the start's file is the service's, read as untrusted).
  async showCopy(): Promise<void> {
    assertNoRefusal(this.rules.unlessFailed(this.state.value.phase, SHOW_COPY));
    const backup = assertFound(this.state.value.failure?.backup, () => new NoCopyKept());
    const backups = join(this.config.dataDir, BACKUPS_FOLDER);
    this.desktop.showItem(this.paths.childOf(backups, relative(backups, backup)));
  }

  private schedule(delayMs: number): void {
    clearTimeout(this.timer ?? undefined);
    this.timer = this.stopped ? null : setTimeout(() => void this.read(), delayMs);
  }

  // One read: the service's report, whether the API answers on the loopback, the step they lead to and
  // the phase after it; the next read after the phase's own wait.
  private async tick(): Promise<void> {
    try {
      const report = await this.report();
      const url = this.rules.urlOf(report);
      const step = this.rules.stepOf({
        packaged: this.options.packaged,
        version: this.config.version,
        report,
        url,
        answers: await this.answers(url),
        taken: this.taken,
        refused: this.refused !== null,
        retrying: this.retrying,
      });
      this.taken.add(step);
      await this.steps[step](url);
      this.move(
        this.rules.nextOf(this.state.value.phase, step),
        this.rules.failureOf(step, report, this.refused),
      );
    } catch (error) {
      this.logger.warn(`This machine's API was not read: ${this.errors.messageOf(error)}`);
    }
    this.schedule(LOCAL_API_READ_EVERY_MS[this.state.value.phase]);
  }

  private move(phase: LocalApiPhase, failure: LocalApiStart['failure']): void {
    this.state.next({ phase, failure, version: this.config.version });
  }

  private report(): Promise<ApiServiceReport> {
    return this.services.apiReport();
  }

  // Whether the API takes requests at its URL: its health answered 200. No URL, or none reached: no.
  private async answers(url: string | null): Promise<boolean> {
    const answered = await Promise.all(
      this.optional.listOf(url).map((given) => this.healthy(given)),
    );
    return answered.includes(true);
  }

  private async healthy(url: string): Promise<boolean> {
    const answer = await this.network
      .send(
        new Request(`${url}${API_HEALTH_PATH}`, {
          headers: [[DESKTOP_HEADERS.client, `${DESKTOP_CLIENT_PREFIX}${this.config.version}`]],
          redirect: 'manual',
        }),
      )
      .catch((error: unknown) => {
        this.logger.debug(
          `This machine's API does not answer yet: ${this.errors.messageOf(error)}`,
        );
        return null;
      });
    return answer?.status === HEALTHY_STATUS;
  }

  private ready(url: string): void {
    this.refused = null;
    this.settings.reached(url);
  }

  // A step of the API's service: refused, the next read says the start failed.
  private async ask(step: ApiStep): Promise<void> {
    const result = await this.services.api(step);
    this.logger.log(`The API's service, ${step}: ${result.said}`);
    this.refused = this.rules.refusedOf(step, result);
  }
}

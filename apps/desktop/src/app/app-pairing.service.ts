import { Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { filter, firstValueFrom, Subject } from 'rxjs';
import { assertFound } from '../common/assert';
import { OptionalUtils } from '../common/utils/optional.utils';
import { RunnerCredentialsUtils } from '../control-plane/utils/runner-credentials.utils';
import { AppSettingsService } from './app-settings.service';
import { AppApprovalService } from './approval/app-approval.service';
import { AppViewService } from './app-view.service';
import { ConfirmationsService } from './confirmations.service';
import { RunnerSocket } from './control-socket/runner-socket.port';
import { RunnerCli } from './runner-cli/runner-cli.port';
import { RunnerCommandsService } from './runner-commands.service';
import { ServiceCommands } from './service-commands/service-commands.port';
import { PHASE_AFTER_PAIRING, SERVICE_REQUESTS } from './runner-app.constants';
import type {
  CommandResult,
  PairingOutcome,
  PairingRun,
  RunnerServiceRequest,
} from './runner-app.interface';
import { ControlPlaneNotNamed } from './runner-app.errors';
import type { PairingEnd } from './runner-app.types';
import { RunnerCommandUtils } from './utils/runner-command.utils';

// The pairing, led by the app (the service starts only a Runner paired). The Runner in
// a terminal's mode, its child, asks the control plane — the release's — for a code; its control
// socket says it, the window shows it, and the application approves it by itself once the person is
// signed in (AppApprovalService): no browser opens. Online, the child is stopped as Ctrl+C stops
// it — the phase Starting… from then on —, and the service installed, which starts it at once and at
// every login: one phase after the other, no state between them. The app quit while it pairs, its
// child is stopped with it: it is started on its own, and would stay.
@Injectable()
export class AppPairingService implements OnApplicationShutdown {
  private readonly cancelled = new Subject<CommandResult>();
  // The Runner being paired, while there is one.
  private run: PairingRun | null = null;

  private readonly ends: Readonly<
    Record<PairingEnd, (url: string, result: CommandResult) => Promise<void>>
  > = {
    paired: () => this.install(),
    cancelled: () => Promise.resolve(),
    ended: (url, result) => {
      this.commands.keepOutcome(result, this.commandsToTry[`${this.settings.thisMachine()}`](url));
      return Promise.resolve();
    },
  };

  // The command to try a pairing that ended with: none on this machine's API, where nobody runs the
  // Runner (D205).
  private readonly commandsToTry: Readonly<Record<`${boolean}`, (url: string) => string | null>> = {
    true: () => null,
    false: (url) => this.commandWords.runnerSaid(['--url', url]),
  };

  private readonly retries: Readonly<Record<`${boolean}`, () => Promise<void>>> = {
    true: () => this.approval.again(),
    false: () => this.pair(),
  };

  constructor(
    private readonly settings: AppSettingsService,
    private readonly socket: RunnerSocket,
    private readonly commands: RunnerCommandsService,
    private readonly confirmations: ConfirmationsService,
    private readonly views: AppViewService,
    private readonly cli: RunnerCli,
    private readonly services: ServiceCommands,
    private readonly credentials: RunnerCredentialsUtils,
    private readonly commandWords: RunnerCommandUtils,
    private readonly optional: OptionalUtils,
    private readonly approval: AppApprovalService,
  ) {}

  async onApplicationShutdown(): Promise<void> {
    await this.run?.stop();
  }

  async pair(): Promise<void> {
    const url = assertFound(this.settings.controlPlane.value, () => new ControlPlaneNotNamed());
    await this.commands.during('pairing', async () => {
      const outcome = await this.paired(url);
      await this.ends[outcome.end](url, outcome.result);
    });
  }

  // Try again, after the person kept their sessions on their other machine or the control plane
  // refused: the code shown approved again while this pairing runs, else a new pairing.
  async tryAgain(): Promise<void> {
    await this.retries[`${this.run !== null}`]();
  }

  cancel(): Promise<void> {
    this.cancelled.next({ ok: true, said: '' });
    return Promise.resolve();
  }

  // Pair again…, always asked: the service stopped, the pairing forgotten — its credentials
  // removed, as a revocation removes them —, and the window pairs the machine again.
  again(): Promise<boolean> {
    return this.confirmations.when('pair_again', () =>
      this.commands.during('unpairing', () => this.forget()),
    );
  }

  // Paired again with the control plane of now, in place of one that is gone (D205): the pairing
  // forgotten, then made. A service that does not stop keeps its pairing, and what it said.
  async anew(): Promise<void> {
    const forgotten = await this.commands.during('unpairing', () => this.forget());
    await Promise.all(this.optional.itemsWhen(forgotten, [this]).map((pairing) => pairing.pair()));
  }

  // The service installed, which starts the Runner paired at once and at every login.
  private async install(): Promise<void> {
    await this.ran(SERVICE_REQUESTS.install);
  }

  // The service stopped, when there is one, then the credentials removed: a service that did not stop
  // keeps its pairing — its Runner runs on with it —, and what it said is kept for the window.
  private async forget(): Promise<boolean> {
    const installed = this.views.current().machine.installed;
    const stops = await Promise.all(
      this.optional
        .itemsWhen(installed, [SERVICE_REQUESTS.stop])
        .map((request) => this.ran(request)),
    );
    const stopped = stops.every(Boolean);
    await Promise.all(
      this.optional.itemsWhen(stopped, [this.credentials]).map((kept) => kept.remove()),
    );
    return stopped;
  }

  // A command of the Runner's service under the phase of this pairing: whether it did it, its failure
  // kept — what it said, with no command to try.
  private async ran(request: RunnerServiceRequest): Promise<boolean> {
    const result = await this.services.runner(request);
    return this.commands.keepOutcome(result, null);
  }

  private async paired(url: string): Promise<PairingOutcome> {
    const run = this.cli.pair(url);
    this.run = run;
    const online = firstValueFrom(
      this.socket.status.pipe(filter((status) => status?.connection === 'online')),
    );
    const outcome = await Promise.race([
      online.then(() => ({ end: 'paired' as const, result: { ok: true, said: '' } })),
      firstValueFrom(this.cancelled).then((result) => ({ end: 'cancelled' as const, result })),
      run.ended.then((result) => ({ end: 'ended' as const, result })),
    ]);
    this.commands.now(PHASE_AFTER_PAIRING[outcome.end]);
    await run.stop();
    this.run = null;
    return outcome;
  }
}

import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { BehaviorSubject } from 'rxjs';
import { assertNoRefusal } from '../../common/assert';
import { ErrorUtils } from '../../common/utils/error.utils';
import type {
  PairingClaimAnswer,
  PairingRequestAnswer,
} from '../../protocol/runners/runners.types';
import type { PairingAsked } from '../control-plane.interface';
import { ControlPlane } from '../control-plane.port';
import { NOT_PAIRED_UNDER_SERVICE, PAIRING_ENDING_REFUSALS } from '../control-plane.constants';
import { RUNNER_START_OPTIONS } from '../../config/config.constants';
import { ApiRefused } from '../control-plane.errors';
import type { RunnerStartOptions } from '../../config/config.interface';
import type { RunnerMode } from '../../config/config.types';
import { RunnerExitService } from '../../common/runner-exit.service';
import { PauseUtils } from '../../common/utils/pause.utils';
import { RunnerCredentialsUtils } from '../utils/runner-credentials.utils';
import { PairingBrowserUtils } from '../utils/pairing-browser.utils';
import { PairingStartUtils } from '../utils/pairing-start.utils';
import { PAIRING_ASK_EVERY_MS } from '../../protocol/runners/runners.constants';

const PENDING: PairingClaimAnswer = { status: 'pending' };

// A Runner with no credentials asks to be paired (D75): it prints a code and the dashboard's link
// that pairs it, opens the browser on the link once per code where it can (D77, PairingBrowserUtils),
// and asks every PAIRING_ASK_EVERY_MS whether its member approved the code, which
// keeps the code valid while it waits. Approved, it keeps its token beside the control plane's URL,
// and connects. A pairing refused PAIRING_EXPIRED — it expired, or the Runner was revoked before it
// took its token — is asked for again, with a new code; any other failure is waited out with the
// same pairing, and logged once until the API answers again. A Runner paired, started with a --url
// naming another control plane, refuses to start. Started by its service, a Runner with no
// credentials asks for no pairing, which nobody would approve: it ends.
@Injectable()
export class RunnerPairingService implements OnModuleInit {
  private readonly logger = new Logger('Runner');
  // Whether the last request was answered: a failure is logged once until one is.
  private reachable = true;
  // The pairing it asks for now, for the Runner app (D157): null once paired, or before it asks.
  readonly asked = new BehaviorSubject<PairingAsked | null>(null);

  // What a Runner with no credentials does, by how it was started.
  private readonly unpaired: Readonly<
    Record<RunnerMode, (stopped: () => boolean) => Promise<void>>
  > = {
    terminal: (stopped) => this.onePairing(stopped),
    service: () => this.end(),
  };

  constructor(
    private readonly api: ControlPlane,
    private readonly credentials: RunnerCredentialsUtils,
    private readonly pause: PauseUtils,
    private readonly errors: ErrorUtils,
    private readonly browser: PairingBrowserUtils,
    private readonly starts: PairingStartUtils,
    private readonly exit: RunnerExitService,
    @Inject(RUNNER_START_OPTIONS) private readonly options: RunnerStartOptions,
  ) {}

  // Before it connects: its start refused, which ends the process (main.ts), if --url names another
  // control plane than its pairing's.
  onModuleInit(): void {
    assertNoRefusal(
      this.starts.refusalOf(this.credentials.read(), this.options, this.credentials.path),
    );
  }

  // Returns once this Runner has credentials, or once it stops.
  async untilPaired(stopped: () => boolean): Promise<void> {
    while (this.credentials.read() === null && !stopped()) {
      this.asked.next({ controlPlane: this.options.url, code: null, approveUrl: null });
      await this.unpaired[this.options.mode](stopped).catch(async (error: unknown) => {
        this.unanswered(error);
        await this.pause.for(PAIRING_ASK_EVERY_MS);
      });
    }
    this.asked.next(null);
  }

  // One pairing asked for, then waited on until it is approved or the Runner stops.
  private async onePairing(stopped: () => boolean): Promise<void> {
    const { url, name } = this.options;
    const pairing = await this.api.requestPairing(url, { name });
    this.reachable = true;
    this.asked.next({ controlPlane: url, code: pairing.code, approveUrl: pairing.approveUrl });
    this.logger.log(
      `Not paired. To pair this machine (${name}), open ${pairing.approveUrl} or enter ${pairing.code} on Settings › This machine`,
    );
    this.browser.open(pairing.approveUrl);
    let answer = PENDING;
    while (answer.status === 'pending' && !stopped()) {
      await this.pause.for(PAIRING_ASK_EVERY_MS);
      answer = await this.claim(pairing);
    }
    await this.keep(answer);
  }

  // An API failing or restarting is waited for with the same pairing: it is still valid when the
  // API answers again, and the member may be entering its code. Only PAIRING_ENDING_REFUSALS end it.
  private async claim({ secret }: PairingRequestAnswer): Promise<PairingClaimAnswer> {
    try {
      const answer = await this.api.claimPairing(this.options.url, { secret });
      this.reachable = true;
      return answer;
    } catch (error) {
      if (this.endsPairing(error)) {
        throw error;
      }
      this.unanswered(error);
      return PENDING;
    }
  }

  // The process ends (main.ts), and with it this loop: until then it waits, asking nothing.
  private async end(): Promise<void> {
    this.exit.request(NOT_PAIRED_UNDER_SERVICE);
    await this.pause.for(PAIRING_ASK_EVERY_MS);
  }

  private endsPairing(error: unknown): boolean {
    return error instanceof ApiRefused && PAIRING_ENDING_REFUSALS.has(error.refusalCode ?? '');
  }

  private async keep(answer: PairingClaimAnswer): Promise<void> {
    if (answer.status !== 'paired') {
      return;
    }
    await this.credentials.write({ url: this.options.url, token: answer.token });
    this.logger.log(
      `Paired with ${answer.personName ?? answer.memberName}: connecting to ${this.options.url}`,
    );
  }

  private unanswered(error: unknown): void {
    if (this.reachable) {
      this.logger.warn(
        `Could not pair with ${this.options.url} (${this.errors.messageOf(error)}): trying again`,
      );
    }
    this.reachable = false;
  }
}

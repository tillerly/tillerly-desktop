import {
  type BeforeApplicationShutdown,
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { Subscription } from 'rxjs';
import { raise } from '../common/assert';
import { DomainError } from '../common/domain-error';
import { ErrorUtils } from '../common/utils/error.utils';
import { RUNNER_CONFIG } from '../config/config.constants';
import type { RunnerConfig } from '../config/config.interface';
import { MachineConfirmationsService } from '../confirmations/machine-confirmations.service';
import type { ConfirmationAnswer } from '../confirmations/confirmations.types';
import { confirmationAnswerSchema } from '../confirmations/confirmations.validators';
import { CONTROL_BAD_BODY, CONTROL_BODY_MAX_BYTES, CONTROL_STATUS_OF } from './control.constants';
import { ControlBodyRefused } from './control.errors';
import type { ControlCall, ControlRefusal } from './control.interface';
import type { ControlRouteKey } from './control.types';
import { RunnerStatusService } from './runner-status.service';
import { ControlAccessUtils } from './utils/control-access.utils';
import { ControlSocketUtils } from './utils/control-socket.utils';
import { ControlStatusUtils } from './utils/control-status.utils';

// The Runner's control socket (D157), what its Runner app reads its state on, as Tailscale's
// LocalAPI and Docker Desktop do: HTTP on a Unix socket, <dataDir>/runner/control.sock, its user's
// only. GET /status answers the state now, GET /watch every change as server-sent events, the state
// now first. It takes two writes since D160: POST /confirmations, the Runner app's answer to a
// job waiting for its machine's confirmation, and DELETE /confirmations/:id, a confirmation removed —
// and nothing else: the Runner app starts and stops it through its service manager. Whether a Runner
// app watches is what a job not confirmed waits for (MachineConfirmationsService). A socket that
// cannot be opened — a path too long for one, a folder it may not write — is logged, and the Runner
// runs without it.
@Injectable()
export class ControlServer implements OnApplicationBootstrap, BeforeApplicationShutdown {
  private readonly logger = new Logger('RunnerControl');
  private readonly server = createServer((req, res) => this.handle(req, res));
  // The GET /watch answers open, each written every change.
  private readonly watchers = new Set<ServerResponse>();
  private subscription: Subscription | null = null;
  private readonly routes: Readonly<Record<ControlRouteKey, (call: ControlCall) => void>> = {
    status: ({ res }) => this.answer(res),
    watch: ({ res }) => this.watch(res),
    answer: ({ req, res }) => void this.confirmation(req, res),
    forget: ({ res, id }) => void this.forget(res, id ?? ''),
  };

  constructor(
    private readonly status: RunnerStatusService,
    private readonly confirmations: MachineConfirmationsService,
    private readonly access: ControlAccessUtils,
    private readonly statuses: ControlStatusUtils,
    private readonly socket: ControlSocketUtils,
    private readonly errors: ErrorUtils,
    @Inject(RUNNER_CONFIG) private readonly config: RunnerConfig,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const path = this.config.controlSocketPath;
    try {
      await this.socket.prepare(path);
      await new Promise<void>((resolve, reject) => {
        this.server.once('error', reject);
        this.server.listen(path, resolve);
      });
      await this.socket.secure(path);
      this.subscription = this.status.changes().subscribe((status) => {
        const event = this.statuses.eventOf(status);
        this.watchers.forEach((res) => res.write(event));
      });
    } catch (error) {
      this.logger.warn(
        `No control socket at ${path} (${this.errors.messageOf(error)}): the Runner app cannot read this Runner's state`,
      );
    }
  }

  async beforeApplicationShutdown(): Promise<void> {
    this.subscription?.unsubscribe();
    this.watchers.forEach((res) => res.end());
    if (!this.server.listening) {
      return;
    }
    this.server.closeAllConnections();
    await new Promise<void>((resolve) => this.server.close(() => resolve()));
    await this.socket.remove(this.config.controlSocketPath);
  }

  private handle(req: IncomingMessage, res: ServerResponse): void {
    const request = { method: req.method, path: req.url ?? '' };
    const refusal = this.access.refusalOf(request);
    const route = this.access.routeOf(request);
    if (refusal || !route) {
      this.refuse(res, refusal ?? CONTROL_BAD_BODY);
      return;
    }
    this.routes[route.key]({ req, res, id: route.id });
  }

  private answer(res: ServerResponse): void {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(this.status.now()));
  }

  private watch(res: ServerResponse): void {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' });
    res.write(this.statuses.eventOf(this.status.now()));
    this.watchers.add(res);
    this.confirmations.watching(true);
    res.on('close', () => {
      this.watchers.delete(res);
      this.confirmations.watching(this.watchers.size > 0);
    });
  }

  // POST /confirmations: the Runner app's answer, every line of the job at once.
  private async confirmation(req: IncomingMessage, res: ServerResponse): Promise<void> {
    try {
      this.confirmations.answer(await this.answerOf(req));
      this.done(res);
    } catch (error) {
      this.refuse(res, this.refusalOf(error));
    }
  }

  // DELETE /confirmations/:id: a line of Confirmed on this machine removed.
  private async forget(res: ServerResponse, id: string): Promise<void> {
    try {
      await this.confirmations.forget(id);
      this.done(res);
    } catch (error) {
      this.refuse(res, this.refusalOf(error));
    }
  }

  // A write's body read with the answer's schema: past CONTROL_BODY_MAX_BYTES, not JSON or of another
  // shape, it is refused. Read to its end — what is past the bound dropped — so that the refusal is
  // answered.
  private answerOf(req: IncomingMessage): Promise<ConfirmationAnswer> {
    return new Promise((resolve, reject) => {
      let text = '';
      let tooLarge = false;
      req.on('data', (chunk: Buffer) => {
        tooLarge = tooLarge || Buffer.byteLength(text) + chunk.length > CONTROL_BODY_MAX_BYTES;
        text = tooLarge ? '' : text + chunk.toString('utf8');
      });
      req.on('end', () => {
        try {
          resolve(
            tooLarge
              ? raise(new ControlBodyRefused())
              : confirmationAnswerSchema.parse(JSON.parse(text)),
          );
        } catch {
          reject(new ControlBodyRefused());
        }
      });
      req.on('error', reject);
    });
  }

  // A refusal of the confirmations by its kind; anything else, a body it could not read.
  private refusalOf(error: unknown): ControlRefusal {
    return error instanceof DomainError
      ? { status: CONTROL_STATUS_OF[error.kind], message: error.message }
      : CONTROL_BAD_BODY;
  }

  private done(res: ServerResponse): void {
    res.writeHead(204);
    res.end();
  }

  private refuse(res: ServerResponse, { status, message }: ControlRefusal): void {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ message }));
  }
}

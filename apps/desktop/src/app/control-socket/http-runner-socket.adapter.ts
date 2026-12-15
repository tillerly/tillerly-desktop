import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { request, type ClientRequest } from 'node:http';
import { BehaviorSubject, distinctUntilChanged, type Observable } from 'rxjs';
import { JsonUtils } from '../../common/utils/json.utils';
import { CONTROL_EVENT, CONTROL_PATHS } from '@tillerly/runner/protocol/control/control.constants';
import type {
  ConfirmationAnswer,
  RunnerStatus,
} from '@tillerly/runner/protocol/control/control.types';
import { runnerStatusSchema } from '@tillerly/runner/protocol/control/control.validators';
import { RUNNER_CONFIG } from '../../config/config.constants';
import type { RunnerConfig } from '../../config/config.interface';
import { SOCKET_RETRY_MS, WRITE_TAKEN } from '../runner-app.constants';
import { SseUtils } from '../utils/sse.utils';
import { RunnerSocket } from './runner-socket.port';

// GET /watch on <dataDir>/runner/control.sock, HTTP on a Unix socket: each event read with the
// Runner's own schema. Refused, or closed — the Runner stopped, or was killed —, it says null and opens
// it again a second later, so the Runner is seen as soon as its service starts it. Its writes (D160)
// are one request each, true when the Runner answers 204.
@Injectable()
export class HttpRunnerSocket
  extends RunnerSocket
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger('RunnerApp');
  private readonly current = new BehaviorSubject<RunnerStatus | null>(null);
  readonly status: Observable<RunnerStatus | null> = this.current.pipe(
    distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
  );
  private watching: ClientRequest | null = null;
  private retry: NodeJS.Timeout | null = null;
  private stopped = false;

  constructor(
    private readonly sse: SseUtils,
    private readonly json: JsonUtils,
    @Inject(RUNNER_CONFIG) private readonly config: RunnerConfig,
  ) {
    super();
  }

  onApplicationBootstrap(): void {
    this.open();
  }

  onApplicationShutdown(): void {
    this.stopped = true;
    if (this.retry) {
      clearTimeout(this.retry);
    }
    this.watching?.destroy();
  }

  answer(answer: ConfirmationAnswer): Promise<boolean> {
    return this.write('POST', CONTROL_PATHS.confirmations, JSON.stringify(answer));
  }

  forget(id: string): Promise<boolean> {
    return this.write('DELETE', `${CONTROL_PATHS.confirmations}/${encodeURIComponent(id)}`, '');
  }

  // One write on the socket: whether the Runner took it. A Runner not listening took nothing.
  private write(method: string, path: string, body: string): Promise<boolean> {
    return new Promise((resolve) => {
      const written = request(
        {
          socketPath: this.config.controlSocketPath,
          path,
          method,
          headers: { 'Content-Type': 'application/json' },
        },
        (res) => {
          res.resume();
          res.on('end', () => resolve(res.statusCode === WRITE_TAKEN));
        },
      );
      written.on('error', () => resolve(false));
      written.end(body);
    });
  }

  private open(): void {
    let text = '';
    const watching = request(
      { socketPath: this.config.controlSocketPath, path: CONTROL_PATHS.watch, method: 'GET' },
      (res) => {
        res.setEncoding('utf8');
        res.on('data', (chunk: string) => {
          const read = this.sse.split(text + chunk, CONTROL_EVENT);
          text = read.rest;
          read.data.forEach((data) => this.read(data));
        });
        // Its close, not its end: a Runner killed ends nothing, and closes all the same.
        res.on('close', () => this.lost());
      },
    );
    watching.on('error', () => this.lost());
    watching.end();
    this.watching = watching;
  }

  private read(data: string): void {
    const status = this.json.parseText({ text: data, schema: runnerStatusSchema });
    if (status) {
      this.current.next(status);
    } else {
      this.logger.warn('The Runner told a state the app does not read: is it of another version?');
    }
  }

  private lost(): void {
    this.current.next(null);
    if (!this.stopped && this.retry === null) {
      this.retry = setTimeout(() => {
        this.retry = null;
        this.open();
      }, SOCKET_RETRY_MS);
    }
  }
}

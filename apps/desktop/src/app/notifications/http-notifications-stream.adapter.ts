import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import {
  distinctUntilChanged,
  filter,
  map,
  type Observable,
  Subject,
  type Subscription,
} from 'rxjs';
import { assertFound, assertNoRefusal } from '../../common/assert';
import { BearerUtils } from '../../common/utils/bearer.utils';
import { ErrorUtils } from '../../common/utils/error.utils';
import { JsonUtils } from '../../common/utils/json.utils';
import { OptionalUtils } from '../../common/utils/optional.utils';
import { ApiRefused, RunnerNotPairedHere } from '../../control-plane/control-plane.errors';
import { RunnerCredentialsUtils } from '../../control-plane/utils/runner-credentials.utils';
import { SseParserUtils } from '../../control-plane/utils/sse-parser.utils';
import { NOTIFICATION_EVENT } from '@tillerly/contracts/notifications/notifications.constants';
import type { Notification } from '@tillerly/contracts/notifications/notifications.types';
import { notificationSchema } from '@tillerly/contracts/notifications/notifications.validators';
import {
  API_PREFIX,
  RUNNER_PATH,
  RUNNER_ROUTES,
} from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import { NOTIFICATIONS_RETRY_MS } from '../runner-app.constants';
import { RunnerSocket } from '../control-socket/runner-socket.port';
import { NotificationsStream } from './notifications-stream.port';

// GET /api/runner/notifications (D158), opened with the Runner's token as the Runner's
// credentials hold it — read again at each opening, so a machine paired again listens with its new
// one —, each event read with the protocol's schema: one of a kind this app does not know is dropped.
// Closed, refused or out of reach, it opens it again NOTIFICATIONS_RETRY_MS later — or as soon as its
// Runner says it is online on its control socket: a machine just paired listens at once, and what is told
// right after its pairing is not lost (live only) —, and logs a failure once, until it changes.
@Injectable()
export class HttpNotificationsStream
  extends NotificationsStream
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger('RunnerApp');
  private readonly heard = new Subject<Notification>();
  readonly notifications: Observable<Notification> = this.heard.asObservable();
  private readonly opens = new Subject<void>();
  readonly opened: Observable<void> = this.opens.asObservable();
  private abort: AbortController | null = null;
  private retry: NodeJS.Timeout | null = null;
  private stopped = false;
  private lastFailure: string | null = null;
  private reading = false;
  private subscription: Subscription | null = null;

  constructor(
    private readonly credentials: RunnerCredentialsUtils,
    private readonly bearer: BearerUtils,
    private readonly sse: SseParserUtils,
    private readonly json: JsonUtils,
    private readonly optional: OptionalUtils,
    private readonly errors: ErrorUtils,
    private readonly socket: RunnerSocket,
  ) {
    super();
  }

  onApplicationBootstrap(): void {
    void this.listen();
    this.subscription = this.socket.status
      .pipe(
        map((status) => status?.connection === 'online'),
        distinctUntilChanged(),
        filter((online) => online),
      )
      .subscribe(() => this.now());
  }

  onApplicationShutdown(): void {
    this.stopped = true;
    this.subscription?.unsubscribe();
    if (this.retry) {
      clearTimeout(this.retry);
    }
    this.abort?.abort();
  }

  // Its Runner came online: the stream opened now, unless one is open already.
  private now(): void {
    if (this.reading || this.stopped) {
      return;
    }
    if (this.retry) {
      clearTimeout(this.retry);
      this.retry = null;
    }
    void this.listen();
  }

  // One stream until it ends, then another a moment later.
  private async listen(): Promise<void> {
    this.reading = true;
    await this.read().catch((error: unknown) => this.failed(this.errors.messageOf(error)));
    this.reading = false;
    if (!this.stopped && this.retry === null) {
      this.retry = setTimeout(() => {
        this.retry = null;
        void this.listen();
      }, NOTIFICATIONS_RETRY_MS);
    }
  }

  private async read(): Promise<void> {
    const paired = assertFound(
      this.credentials.read(),
      () => new RunnerNotPairedHere(this.credentials.path),
    );
    const abort = new AbortController();
    this.abort = abort;
    const response = await fetch(
      `${paired.url}/${API_PREFIX}/${RUNNER_PATH}/${RUNNER_ROUTES.notifications}`,
      {
        headers: { Authorization: this.bearer.headerOf(paired.token), Accept: 'text/event-stream' },
        signal: abort.signal,
      },
    );
    assertNoRefusal(response.ok ? null : new ApiRefused(response.status, null, 'no stream'));
    const reader = assertFound(
      response.body,
      () => new ApiRefused(response.status, null, 'no stream'),
    ).getReader();
    this.listening();
    const decoder = new TextDecoder();
    let rest = '';
    for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
      const parsed = this.sse.parse(`${rest}${decoder.decode(chunk.value, { stream: true })}`);
      rest = parsed.rest;
      parsed.events
        .filter((event) => event.type === NOTIFICATION_EVENT)
        .flatMap((event) =>
          this.optional.listOf(
            this.json.parseText({ text: event.data, schema: notificationSchema }),
          ),
        )
        .forEach((notification) => this.heard.next(notification));
    }
  }

  private listening(): void {
    this.lastFailure = null;
    this.logger.log('Listening to the notifications of the control plane');
    this.opens.next();
  }

  private failed(message: string): void {
    if (!this.stopped && message !== this.lastFailure) {
      this.logger.warn(`The notifications cannot be heard (${message}): trying again`);
    }
    this.lastFailure = message;
  }
}

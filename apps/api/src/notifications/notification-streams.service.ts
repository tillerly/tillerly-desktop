import { Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import {
  defer,
  finalize,
  interval,
  map,
  merge,
  type Observable,
  Subject,
  Subscription,
  takeUntil,
} from 'rxjs';
import { NOTIFICATION_EVENT } from '@tillerly/runner/protocol/notifications/notifications.constants';
import type { Notification } from '@tillerly/runner/protocol/notifications/notifications.types';
import { RunnersService } from '../runners/runners.service';
import type { PairedRunnerRef } from '../runners/runners.interface';
import { NOTIFICATION_KEEPALIVE, NOTIFICATION_KEEPALIVE_MS } from './notifications.constants';
import type { NotificationStream, NotificationStreamEvent } from './notifications.interface';

// The open streams of the people's Runner apps (GET /api/runner/notifications, D158, D175), kept
// alive by a comment until either side closes it. Several per person, never refused: the app beside
// the Runner's own stream, and another start of it while the first one's closes. A person's Runner
// revoked, or paired again, closes theirs: the app opens it again with its new token. Live only: a
// notification with no stream open is told to nobody — what waits is counted when one opens
// (NotificationsService, D161).
@Injectable()
export class NotificationStreamsService implements OnModuleInit, OnModuleDestroy {
  // The open streams, by person. An empty set stays once its last stream closed: one per person.
  private readonly streams = new Map<string, Set<NotificationStream>>();
  private readonly subscriptions = new Subscription();

  constructor(private readonly runners: RunnersService) {}

  onModuleInit(): void {
    this.subscriptions.add(this.runners.revocations.subscribe((userId) => this.endAll(userId)));
  }

  onModuleDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  // A stream of the person's, beginning with what `first` gives — told to it alone.
  open(
    runner: PairedRunnerRef,
    first: Observable<Notification>,
  ): Observable<NotificationStreamEvent> {
    return defer(() => this.connect(runner.userId, first));
  }

  // To every open stream of the person.
  push(userId: string, notification: Notification): void {
    this.streams.get(userId)?.forEach((stream) => stream.push(notification));
  }

  private connect(
    userId: string,
    first: Observable<Notification>,
  ): Observable<NotificationStreamEvent> {
    const events = new Subject<NotificationStreamEvent>();
    const ended = new Subject<void>();
    const stream: NotificationStream = {
      push: (notification) => events.next(this.eventOf(notification)),
      end: () => ended.next(),
    };
    this.streamsOf(userId).add(stream);
    return merge(
      first.pipe(map((notification) => this.eventOf(notification))),
      events,
      interval(NOTIFICATION_KEEPALIVE_MS).pipe(map(() => NOTIFICATION_KEEPALIVE)),
    ).pipe(
      takeUntil(ended),
      finalize(() => this.streamsOf(userId).delete(stream)),
    );
  }

  private eventOf(notification: Notification): NotificationStreamEvent {
    return { type: NOTIFICATION_EVENT, data: notification };
  }

  private streamsOf(userId: string): Set<NotificationStream> {
    const streams = this.streams.get(userId) ?? new Set<NotificationStream>();
    this.streams.set(userId, streams);
    return streams;
  }

  private endAll(userId: string): void {
    Array.from(this.streamsOf(userId)).forEach((stream) => stream.end());
  }
}

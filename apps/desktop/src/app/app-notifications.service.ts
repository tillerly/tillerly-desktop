import {
  Injectable,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import type { Subscription } from 'rxjs';
import { Desktop } from './desktop/desktop.port';
import { NotificationsStream } from './notifications/notifications-stream.port';
import type { DesktopNotification } from './runner-app.interface';
import type { Notification } from '@tillerly/contracts/notifications/notifications.types';
import { AppWordsUtils } from './utils/app-words.utils';
import { DashboardLinksUtils } from './utils/dashboard-links.utils';

// What waits for the member, shown by their machine (D158): each notification of the control
// plane, in the words of the app's bundle, its click opening its page in the dashboard's window
// (D180) — the path of the control plane's link, on the window's own origin. The control plane sends
// none of a kind the member muted (D161): the app filters nothing.
@Injectable()
export class AppNotificationsService implements OnApplicationBootstrap, OnApplicationShutdown {
  private subscription: Subscription | null = null;

  constructor(
    private readonly stream: NotificationsStream,
    private readonly words: AppWordsUtils,
    private readonly links: DashboardLinksUtils,
    private readonly desktop: Desktop,
  ) {}

  onApplicationBootstrap(): void {
    this.subscription = this.stream.notifications.subscribe((notification) =>
      this.desktop.notify(this.shown(notification)),
    );
  }

  onApplicationShutdown(): void {
    this.subscription?.unsubscribe();
  }

  private shown(notification: Notification): DesktopNotification {
    const words = this.words.notificationOf(notification);
    return { title: words.title, body: words.body, path: this.links.pathOf(notification.link) };
  }
}

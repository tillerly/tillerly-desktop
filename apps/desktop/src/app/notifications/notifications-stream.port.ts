import type { Observable } from 'rxjs';
import type { Notification } from '@tillerly/contracts/notifications/notifications.types';

// What waits for the member, as their control plane tells it to the Runner app (D158): each
// notification of GET /api/runner/notifications, live only — what was told while the app was off, or
// the stream closed, is not told again: the stream begins with the count of what waits (D161) —; and
// each time the stream opened, when the member's mutes are read again.
export abstract class NotificationsStream {
  abstract readonly notifications: Observable<Notification>;
  abstract readonly opened: Observable<void>;
}

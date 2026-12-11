import type {
  Notification,
  NotificationMutes,
} from '@tillerly/runner/protocol/notifications/notifications.types';

// What the API writes on a Runner app's stream (GET /api/runner/notifications): a notification, or
// the comment that keeps it alive.
export interface NotificationStreamEvent {
  type?: string;
  data?: Notification;
  comment?: string;
}

// One open stream of a member's Runner app: what is written to it, and how it is closed from this
// side (its Runner revoked, or paired again).
export interface NotificationStream {
  push: (notification: Notification) => void;
  end: () => void;
}

// What the summary of a stream opened counts (D161): the member's mutes, their open human
// actions and their Permission requests still waiting.
export interface WaitingFacts {
  mutes: NotificationMutes;
  openActions: number;
  pendingRequests: number;
}

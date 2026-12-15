import type { z } from 'zod';
import type {
  mutableNotificationKindSchema,
  notificationKindSchema,
  notificationMutesSchema,
  notificationSchema,
} from './notifications.validators';

export type NotificationKind = z.infer<typeof notificationKindSchema>;

export type Notification = z.infer<typeof notificationSchema>;

// A kind of notification the member may mute: every one but a Permission request and the summary of
// what waits (D161).
export type MutableNotificationKind = z.infer<typeof mutableNotificationKindSchema>;

export type NotificationMutes = z.infer<typeof notificationMutesSchema>;

// A notification of a tenant's work before it is told (D158): everything but its tenant, which
// the telling names once it knows whose work it is, and its dashboard's page as a path, which the
// telling writes into its tenant's pages.
export type WorkNotification = Omit<Notification, 'tenant' | 'link'> & { path: string };

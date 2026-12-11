import type { Notification } from '@tillerly/runner/protocol/notifications/notifications.types';

// A notification of a tenant's work before it is told (D158): everything but its tenant, which
// the telling names once it knows whose work it is, and its dashboard's page as a path, which the
// telling writes into its tenant's pages.
export type WorkNotification = Omit<Notification, 'tenant' | 'link'> & { path: string };

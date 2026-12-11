import type { MutableNotificationKind } from '@tillerly/runner/protocol/notifications/notifications.types';
import { PROJECTS_SOURCES } from '@tillerly/runner/protocol/settings/settings.constants';

// A member who never chose: their folder, the one source before a member could choose.
export const DEFAULT_PROJECTS_SOURCE = 'folder' satisfies (typeof PROJECTS_SOURCES)[number];

// A member who never chose their notifications (D161): another agent's failed session muted.
// The column's default (schema.prisma) says the same for a row made by another write.
export const DEFAULT_MUTED_NOTIFICATIONS: readonly MutableNotificationKind[] = ['session_failed'];

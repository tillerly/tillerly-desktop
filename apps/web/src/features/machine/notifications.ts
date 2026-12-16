import type { MutableNotificationKind } from '@tillerly/contracts/notifications/notifications.types';
import type { DesktopMutes } from '@tillerly/desktop/bridge/bridge.types';

// The notifications the person's machines show (D161): the kinds listed, what needs them first and another
// agent's failed session last, whether each is shown, and whether its box may be changed — only once the
// control plane answered a read. A Permission request is never muted: it is shown locked, above them.
export const NOTIFICATION_KINDS = [
  'human_action',
  'build_failed',
  'pull_request_opened',
  'session_failed',
] as const satisfies readonly MutableNotificationKind[];

// Not read, no box is checked.
export const isShown = (mutes: DesktopMutes, kind: MutableNotificationKind): boolean =>
  mutes.muted !== null && !mutes.muted.includes(kind);

export const canChange = (mutes: DesktopMutes): boolean => mutes.muted !== null;

import type { MutableNotificationKind } from '@runner/protocol/notifications/notifications.types';
import type { MutesView } from '@runner/runner-app/runner-app.interface';

// Notifications in Settings of this machine (D161): the kinds it lists, whether each is shown, and
// whether its boxes may be changed — only once the control plane answered a read of the mutes.
//
// The kinds of notification Settings of this machine shows or mutes, in the wireframe's order:
// what needs the member first, another actor's failed session last. A Permission request is never
// muted (D161): it is shown locked, above them.
export const NOTIFICATION_KINDS = [
  'human_action',
  'build_failed',
  'pull_request_opened',
  'session_failed',
] as const satisfies readonly MutableNotificationKind[];

// Whether a box left the kind muted: anything but checked (Radix's checked state may be
// 'indeterminate', which no box here shows).
export const isMutedBy = (checked: boolean | 'indeterminate'): boolean => checked !== true;

// Whether a kind is shown: the mutes read, and it not among them. Not read, no box is checked.
export const isShown = (mutes: MutesView, kind: MutableNotificationKind): boolean =>
  mutes.muted !== null && !mutes.muted.includes(kind);

// Whether the boxes may be changed: only once the control plane answered a read (D161).
export const canChange = (mutes: MutesView): boolean => mutes.muted !== null;

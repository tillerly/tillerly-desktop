import { z } from 'zod';
import { workTenantSchema } from '@tillerly/runner/protocol/tenants/tenants.validators';
import { NOTIFICATION_TITLE_MAX } from './notifications.constants';

// What waits for a member, told to their Tillerly Desktop (D158): a human action opened on a ticket
// of theirs — a resolver's session that stopped or failed among them (D159) —, a build failed
// on the pull request of a ticket of theirs, a pull request a resolver opened for a ticket of theirs,
// another actor's session of theirs that failed, a session of theirs that asks a Permission request
// (D154, never muted: D161), and the count of what waits for them when their app's stream opens
// (`waiting`, D161). A closed set: a kind is added to it, never renamed; an app that does not
// know one ignores it.
export const notificationKindSchema = z.enum([
  'human_action',
  'build_failed',
  'pull_request_opened',
  'session_failed',
  'permission_request',
  'waiting',
]);

// The kinds a member mutes (D161): all but a Permission request, which a session waits on, and
// the summary of what waits, which has no box of its own. The API's column holds only these
// (a CHECK).
export const mutableNotificationKindSchema = notificationKindSchema.exclude([
  'permission_request',
  'waiting',
]);

// The member's mutes (GET and PUT /api/runner/notification-mutes, D161): the kinds their Runner
// applications do not show — the API does not send them —, each once.
export const notificationMutesSchema = z.object({
  muted: z
    .array(mutableNotificationKindSchema)
    .max(mutableNotificationKindSchema.options.length)
    .transform((kinds) => Array.from(new Set(kinds))),
});

// One notification on GET /api/runner/notifications (event NOTIFICATION_EVENT): its kind, the ticket
// it is about, if any, its title on the tracker or the words of what waits, if any, the page it opens,
// and how many things wait — `waiting`'s alone, null for the others; absent from an API before D161,
// read as null. The API decides what and to whom; the application writes its words from its bundle (D100,
// D137).
export const notificationSchema = z.object({
  kind: notificationKindSchema,
  ticketKey: z.string().min(1).nullable(),
  title: z.string().min(1).max(NOTIFICATION_TITLE_MAX).nullable(),
  link: z.url({ protocol: /^https?$/ }),
  count: z.number().int().min(1).nullable().default(null),
  // Whose work it is (D175): a person's app hears every tenant of theirs, each named; absent
  // from an older API, read as null.
  tenant: workTenantSchema.nullable().default(null),
});

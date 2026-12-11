import { z } from 'zod';
import { controlPlaneUrlSchema } from '../control-plane/control-plane.validators';
import {
  CONTROL_CHARACTERS,
  DATA_DIR_VARIABLE,
  SERVICE_ENVIRONMENT,
} from '../service/service.constants';
import { environmentNameSchema } from '../service/service.validators';
import { mutableNotificationKindSchema } from '../protocol/notifications/notifications.validators';
import {
  APP_COMMAND,
  APP_UNINSTALL,
  COPIED_MAX,
  OUTSIDE_LINK_MAX,
  OUTSIDE_LINK_PREFIX,
  RUNNER_VALUE_MAX,
  UNSETTABLE_VARIABLES,
} from './runner-app.constants';

// The Runner app's own contract (D157): what its window may ask of it over IPC, read in the main
// process before anything is done with it — a renderer is untrusted —, and what it is started with.

export const appActionSchema = z.enum([
  'start',
  'stop',
  'restart',
  // Tillerly Desktop's update: downloaded when asked, again after a failure, installed by
  // a restart.
  'download_update',
  'retry_update',
  'restart_to_update',
  'open_tillerly',
  'open_runner',
  'open_harness',
  'open_policies',
  'open_settings',
  'show_logs',
  'cancel_pairing',
  'pair_again',
  'quit',
]);

export const dashboardPageSchema = z.enum(['runner', 'harness', 'policies']);

// A value typed for a variable: whole, with no line break nor another control character a service's
// file cannot hold.
export const settableValueSchema = z
  .string()
  .min(1)
  .max(RUNNER_VALUE_MAX)
  .refine((value) => !CONTROL_CHARACTERS.test(value), 'A value holds no line break');

// A variable the window may change: a name the Runner takes, and none the service records itself
// (install's, from its terminal) nor one that changes how Node or the system's loader run the
// Runner's own commands, which get the values typed in their environment.
export const settableNameSchema = environmentNameSchema.refine(
  (name) =>
    !SERVICE_ENVIRONMENT.concat(DATA_DIR_VARIABLE).includes(name) &&
    !UNSETTABLE_VARIABLES.test(name),
  'The Runner sets this variable itself',
);

export const environmentChangeSchema = z.object({
  set: z.array(z.object({ name: settableNameSchema, value: settableValueSchema })),
  unset: z.array(settableNameSchema),
});

// A link from outside the application (D180): tillerly://<page>#<fragment>, which the hosted
// hand-off page gives it. Which pages it may open is OutsideLinksUtils'.
export const outsideLinkSchema = z.string().startsWith(OUTSIDE_LINK_PREFIX).max(OUTSIDE_LINK_MAX);

// tillerly-runner app [--url <control plane>] [--login] [--update-feed <url>] [tillerly://…], and the
// Runner it drives: the Node that ran it and its real path, or its own; the dashboard's
// development server, in development; a link it was opened with; and, not installed, a feed
// of updates of its own: development's and the tests'.
export const appOptionsSchema = z.object({
  url: controlPlaneUrlSchema.nullable(),
  login: z.boolean(),
  // Tillerly Desktop installed, not started by tillerly-runner app from a Node of npm or the
  // repository: its Runner is its own binary run as Node on its asar.
  packaged: z.boolean(),
  node: z.string().min(1),
  script: z.string().min(1),
  updateFeed: z.url({ protocol: /^https?$/ }).nullable(),
  dashboardServer: controlPlaneUrlSchema.nullable(),
  link: outsideLinkSchema.nullable(),
});

// What the app keeps on the machine (<dataDir>/runner/app.json): the control plane it pairs with, from
// --url, so that it pairs the machine again once revoked. The mutes an app of 0.5.0 kept there
// are read no longer — the API keeps them for the member (D161) — and dropped at its next write.
export const appSettingsSchema = z.object({
  controlPlane: controlPlaneUrlSchema.nullable(),
});

// A kind of notification muted or shown again, from the window's Notifications: one the member
// may mute (D161).
export const notificationMuteSchema = z.object({
  kind: mutableNotificationKindSchema,
  muted: z.boolean(),
});

// tillerly-runner app [--url <control plane>] [--login] | app uninstall.
export const appArgumentsSchema = z.object({
  positionals: z.union([
    z.tuple([z.literal(APP_COMMAND)]),
    z.tuple([z.literal(APP_COMMAND), z.literal(APP_UNINSTALL)]),
  ]),
  url: controlPlaneUrlSchema.optional(),
  login: z.boolean().default(false),
});

// What a later start of the app tells the one that runs (main.ts): the control plane it was given, and
// the link it was opened with (Linux's desktop entry). Another process's word: read before it is
// used, and none when it does not read.
export const secondInstanceSchema = z
  .object({
    url: controlPlaneUrlSchema.nullable(),
    link: outsideLinkSchema.nullable().catch(null),
  })
  .catch({ url: null, link: null });

// A text the window copies: a command.
export const copiedTextSchema = z.string().max(COPIED_MAX);

// What Electron's package answers when Node requires it: its binary's path.
export const electronPathSchema = z.string().min(1);

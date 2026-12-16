import { z } from 'zod';
import { controlPlaneUrlSchema } from '@tillerly/runner/protocol/control/control.validators';
import {
  CONTROL_CHARACTERS,
  DATA_DIR_VARIABLE,
  SERVICE_ENVIRONMENT,
} from '../service/service.constants';
import { environmentNameSchema } from '../service/service.validators';
import { mutableNotificationKindSchema } from '@tillerly/contracts/notifications/notifications.validators';
import {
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
  // The person's sessions (D204): held, started again, or ended.
  'pause',
  'resume',
  'stop_now',
  // This machine repaired once more, after it failed (D205).
  'try_again',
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

// The Runner the end-to-end tests stand in (TestRunnerUtils): the Node that runs it and its script,
// both named.
export const testRunnerSchema = z.object({ node: z.string().min(1), script: z.string().min(1) });

// Tillerly Desktop as it was started — [--url <control plane>] [--login] [--update-feed <url>]
// [--repair-after <ms>] [tillerly://…] —, and in what (D200): its binary, which runs the Runner it pairs as Node, and the
// folder of its bundles; the dashboard's development server, in development; a link it was opened
// with; and, not installed, a feed of updates of its own, development's and the tests', and how long a
// silent Runner waits for its repair, the tests'.
export const appOptionsSchema = z.object({
  url: controlPlaneUrlSchema.nullable(),
  login: z.boolean(),
  // Tillerly Desktop installed (Electron's app.isPackaged), not started from the repository.
  packaged: z.boolean(),
  node: z.string().min(1),
  bundleDir: z.string().min(1),
  // The Runner the end-to-end tests stand in, run instead of the bundle's and of the services of the
  // machine (TestRunnerUtils); none in an application installed.
  testRunner: testRunnerSchema.nullable(),
  updateFeed: z.url({ protocol: /^https?$/ }).nullable(),
  repairAfterMs: z.number().int().positive().nullable(),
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

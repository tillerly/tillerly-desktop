import { z } from 'zod';
import { controlPlaneUrlSchema } from '@tillerly/runner/protocol/control/control.validators';
import { mutableNotificationKindSchema } from '@tillerly/contracts/notifications/notifications.validators';
import { OUTSIDE_LINK_MAX, OUTSIDE_LINK_PREFIX } from './runner-app.constants';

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
  'open_machine',
  'show_logs',
  // The window of a Machine confirmation opened again, while a job asks (D220).
  'open_confirmation',
  // The pairing, with another's control plane (D180).
  'pair',
  'cancel_pairing',
  'approve_again',
  'pair_again',
  'quit',
]);

// A link from outside the application (D180): tillerly://<page>#<fragment>, which the hosted
// hand-off page gives it. Which pages it may open is OutsideLinksUtils'.
export const outsideLinkSchema = z.string().startsWith(OUTSIDE_LINK_PREFIX).max(OUTSIDE_LINK_MAX);

// The Runner the end-to-end tests stand in (TestRunnerUtils): the Node that runs it and its script,
// both named.
export const testRunnerSchema = z.object({ node: z.string().min(1), script: z.string().min(1) });

// Tillerly Desktop as it was started — [--url <control plane>] [--login] [--update-feed <url>]
// [--repair-after <ms>] [--translated] [tillerly://…] —, and in what (D200): its binary, which runs the Runner it pairs as Node, and the
// folder of its bundles; the dashboard's development server, in development; a link it was opened
// with; whether it runs translated (D233); and, not installed, a feed of updates of its own,
// development's and the tests', and how long a silent Runner waits for its repair, the tests'.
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
  // Its Intel build running under Rosetta on Apple silicon (D233): Electron's
  // app.runningUnderARM64Translation, or, not installed, --translated, the tests'.
  translated: z.boolean(),
  dashboardServer: controlPlaneUrlSchema.nullable(),
  link: outsideLinkSchema.nullable(),
});

// What the app keeps on the machine (<dataDir>/runner/app.json): the control plane it pairs with, from
// --url, so that it pairs the machine again once revoked. The mutes an app of 0.5.0 kept there
// are read no longer — the API keeps them for the member (D161) — and dropped at its next write.
export const appSettingsSchema = z.object({
  controlPlane: controlPlaneUrlSchema.nullable(),
});

// A kind of notification muted or shown again, from Settings › This machine: one the member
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

// What Electron's package answers when Node requires it: its binary's path.
export const electronPathSchema = z.string().min(1);

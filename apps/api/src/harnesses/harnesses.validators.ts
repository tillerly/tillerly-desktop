import { z } from 'zod';
import {
  harnessAuthModeSchema,
  harnessUsageWindowSchema,
} from '@tillerly/runner/protocol/harnesses/harnesses.validators';
import { credentialSummarySchema } from '../credentials/credentials.validators';
import { runnerAnswerSchema } from '../runners/runners.validators';
import { healthStatusSchema } from '../common/common.validators';

export const updateHarnessConfigurationBodySchema = z.object({
  binaryPath: z.string().trim().nullable().optional(),
  authMode: harnessAuthModeSchema.optional(),
  defaultModelId: z.string().nullable().optional(),
});

// A member's choice of a model of the catalogue (D44): on or off, for them. Its name is the code's.
export const updateModelBodySchema = z.object({ enabled: z.boolean() });

// A member's configuration of a harness (D44), or the defaults when they changed nothing of it.
export const harnessConfigurationViewSchema = z.object({
  binaryPath: z.string().nullable(),
  resolvedBinaryPath: z.string().nullable(),
  authMode: harnessAuthModeSchema,
  defaultModelId: z.string().nullable(),
  status: healthStatusSchema,
  statusMessage: z.string().nullable(),
  version: z.string().nullable(),
  checkedAt: z.string().nullable(),
  // The machine of the Runner that checked it.
  checkedOn: z.string().nullable(),
  // Whether the Runner answered the last check it was asked (Check, a change of the CLI or the
  // login): the page reads the harness again while it is awaited.
  answer: runnerAnswerSchema,
});

export const modelViewSchema = z.object({
  id: z.string(),
  key: z.string(),
  name: z.string(),
  enabled: z.boolean(),
});

// How a harness's account logs in again, as the Harness page says it with the harness's own names
// (HarnessGuidance): a command used inside its CLI (Claude Code's /login), or a command run as it is
// (codex login).
export const harnessLoginWaySchema = z.enum(['in_cli', 'command']);

// Where the Runner looks for a harness's CLI when its member set no path, as the Harness page says
// it: PATH, then where its installers write it (Claude Code), or PATH only — never an editor's
// extension (D176).
export const harnessCliLookupSchema = z.enum(['path_then_installers', 'path']);

// What the Harness page says of a harness's login, its API key and its CLI (D105): names and ways,
// never sentences. The page's bundle holds one sentence per way and puts these names in it, so a new
// harness brings its names here and no word to the dashboard.
export const harnessGuidanceSchema = z.object({
  // The account its CLI logs in with, as the toggle names it: "Claude" ("Claude account login").
  account: z.string(),
  // Who issues its API key ("Anthropic API key"), and where one is created.
  keyVendor: z.string(),
  keyConsole: z.string(),
  // The environment variable each session reads the key from.
  apiKeyEnv: z.string(),
  // The command that starts its CLI.
  command: z.string(),
  // How its account logs in again, and with which command.
  login: harnessLoginWaySchema,
  loginCommand: z.string(),
  // Where the Runner looks for its CLI when no path is set.
  cliLookup: harnessCliLookupSchema,
  // The command it tells the usage of its plan with.
  usageCommand: z.string(),
});

export const harnessViewSchema = z.object({
  id: z.string(),
  key: z.string(),
  name: z.string(),
  description: z.string(),
  available: z.boolean(),
  // The harness the member's agents run on: the one they selected, else the catalogue's default.
  selected: z.boolean(),
  configuration: harnessConfigurationViewSchema,
  // The catalogue's models, each enabled or not by the member (enabled when they never chose).
  models: z.array(modelViewSchema),
  credential: credentialSummarySchema.nullable(),
  // Its names, for the words of the page: its plug-in's (HarnessCatalogueUtils.guidanceOf).
  guidance: harnessGuidanceSchema,
});

// ok: the limits of the plan; api_key: billed per token, no plan; unsupported: the harness cannot
// tell; error: the last reading failed (the windows are the ones read before, if any); unread: the
// member's Runner has not read it since the API started (it reads it every 5 minutes).
export const harnessUsageStateSchema = z.enum(['ok', 'api_key', 'unsupported', 'error', 'unread']);

export const harnessUsageViewSchema = z.object({
  harnessId: z.string(),
  state: harnessUsageStateSchema,
  windows: z.array(harnessUsageWindowSchema),
  details: z.string().nullable(),
  message: z.string().nullable(),
  // When the windows were read.
  readAt: z.string().nullable(),
  // Whether the Runner answered the last reading it was asked (Refresh, a change of the CLI or the
  // login): the page reads the usage again while it is awaited.
  answer: runnerAnswerSchema,
});

// The list GET /api/harnesses answers.
export const harnessViewsSchema = z.array(harnessViewSchema);

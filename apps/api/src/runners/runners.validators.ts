import { z } from 'zod';
import { errorAnswerSchema } from '../common/common.validators';

// The code a person's Runner printed, as typed.
const pairingCodeSchema = z.string().trim().min(1).max(32);

// PUT /api/runners/mine: the code, to pair its Runner; and whether it replaces the Runner of another
// machine of the person's — without it, a pairing while one is paired is refused
// RUNNER_ON_ANOTHER_MACHINE.
export const pairRunnerBodySchema = z.object({
  code: pairingCodeSchema,
  replace: z.boolean().default(false),
});

// GET /api/runners/pairings/:code: the code, to see which Runner asks with it before pairing it.
export const pairingCodeParamsSchema = z.object({ code: pairingCodeSchema });

// Where a paired Runner is, derived by the API with the rule its waiting sessions' reason reads:
// online; connecting — paired, never seen, within RUNNER_CONNECTING_MS of its pairing —; offline.
export const runnerPresenceSchema = z.enum(['online', 'connecting', 'offline']);

export const runnerViewSchema = z.object({
  name: z.string(),
  online: z.boolean(),
  // Its state, by the API's rule: the dashboard says it as it is, never derives it.
  state: runnerPresenceSchema,
  lastSeenAt: z.string().nullable(),
  pairedAt: z.string(),
  // The person's sessions running now, in every tenant of theirs: on this Runner, as a person has one
  // (D6). A new pairing or a revocation stops them.
  runningSessions: z.number(),
  // Its package's version, as its last hello said: shown, never decided by (D117); null before
  // its first hello, or from a Runner older than 8f-1.
  version: z.string().nullable(),
  // Whether its last hello was refused for a wire older than the API accepts: it ended, and waits to
  // be updated (RUNNER_UPDATE).
  outdated: z.boolean(),
});

// Settings › This machine: the person's Runner, if one is paired — the same in every tenant of theirs.
export const myRunnerViewSchema = z.object({
  runner: runnerViewSchema.nullable(),
  // Whether the person paused their sessions (D204): none starts until they resume them.
  paused: z.boolean(),
  // The control plane a Runner is started with (--url, D77): the command Settings › This machine shows.
  controlPlaneUrl: z.string(),
});

// A Runner asking to be paired with a code, as the person sees it before pairing it (D77): the
// name it gives itself, which anyone starting one chooses, and when it asked.
export const pairingRequestViewSchema = z.object({
  name: z.string(),
  askedAt: z.string(),
});

// Whether the member's Runner answered what it was last asked: nothing is awaited
// (answered, or nothing asked), waiting for its answer, or none came in RUNNER_ANSWER_WAIT_MS and
// nothing it reported since.
export const runnerAnswerSchema = z.enum(['none', 'waiting', 'silent']);

// A member's Runner as Settings › Teams shows it: its machine, whether it is connected now and
// when it was last seen.
export const memberRunnerViewSchema = z.object({
  name: z.string(),
  online: z.boolean(),
  lastSeenAt: z.string().nullable(),
});

// PUT /api/runners/mine refused while another machine of the person's is paired (D175): which
// machine, when it was last seen (null: never yet), and how many sessions run on it now — what the
// dashboard and Tillerly Desktop name before asking whether the sessions move here.
export const runnerOnAnotherMachineAnswerSchema = errorAnswerSchema.extend({
  machine: z.string(),
  lastSeenAt: z.string().nullable(),
  runningSessions: z.number().int().min(0),
});

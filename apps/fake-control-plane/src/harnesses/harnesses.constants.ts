import type { UpdateHarnessConfigurationBody } from '@tillerly/contracts/harnesses/harnesses.types';
import type { HarnessRequest } from '@tillerly/runner/protocol/runners/runners.types';
import { ACME_IDS } from '../world/world.constants';

// The refusals of a harness and a model, as the API names them (HarnessNotFound, ModelNotFound).
export const HARNESS_NOT_FOUND = 'HARNESS_NOT_FOUND';
export const MODEL_NOT_FOUND = 'MODEL_NOT_FOUND';

// The example's harness, Claude Code (the API's catalogue row), by its id.
export const EXAMPLE_HARNESS_ID = ACME_IDS.harness;

// Where the example person's Runner found its CLI, and which version it is.
export const EXAMPLE_CLI_PATH = '/home/robin/.local/bin/claude';
export const EXAMPLE_CLI_VERSION = '2.1.280';

// The id of a model of the catalogue, by its key.
export const MODEL_ID_PREFIX = 'model-';

// The example's plan usage: the limits of the account logged in, as the Runner read them.
export const EXAMPLE_USAGE_WINDOWS = [
  { label: 'Current session', percent: 32, resets: 'in 3 hours' },
  { label: 'Current week (all models)', percent: 58, resets: 'Monday' },
] as const;

// What of a harness's configuration the person's Runner reads, and what a change of one asks it again:
// the API's rule (RUNNER_READS and RunnerAskUtils), which the fake may not
// import — the API's harnesses.constants.ts names the catalogue's plug-in, a class.
export const RUNNER_READS: readonly (keyof UpdateHarnessConfigurationBody)[] = [
  'binaryPath',
  'authMode',
];
export const ASKED_AGAIN: readonly HarnessRequest[] = ['check', 'usage'];

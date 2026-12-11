// The command the machine's settings are written with (D176): `tillerly-runner config …`, its
// first argument.
export const CONFIG_COMMAND = 'config';

// What a harness's path is set by: `config <harness>-path <path>`, its key before the suffix.
export const HARNESS_PATH_SUFFIX = '-path';

// How `tillerly-runner config` is used, said with each refusal.
export const CONFIG_USAGE =
  'Usage: tillerly-runner config show | <harness>-path <path> | <harness>-path --unset | cache add|remove <path> | no-read add|remove <path> | variable add|remove <NAME> | link-allow add|remove <path>';

// What `config show` says of a list the machine added nothing to.
export const NONE_ADDED = 'none added';

// The command the machine's settings are read and written with (D176): `tillerly-runner config …`, its
// first argument; `show` reads them.
export const CONFIG_COMMAND = 'config';
export const CONFIG_SHOW = 'show';

// What a harness's path is set by: `config <harness>-path <path>`, its key before the suffix.
export const HARNESS_PATH_SUFFIX = '-path';

// The command's options: a harness's path looked up again, and the settings answered as one line of JSON
// rather than as a terminal says them, for the application that runs it (D206).
export const CONFIG_UNSET = 'unset';
export const CONFIG_JSON = 'json';

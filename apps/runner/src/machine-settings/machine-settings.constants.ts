// How `tillerly-runner config` is used, said with each refusal.
export const CONFIG_USAGE =
  'Usage: tillerly-runner config show | <harness>-path <path> | <harness>-path --unset | cache add|remove <path> | no-read add|remove <path> | variable add|remove <NAME> | link-allow add|remove <path>, and --json (in the repository: npm run runner -- config …)';

// What `config show` says of a list the machine added nothing to.
export const NONE_ADDED = 'none added';

// macOS's firmlink of the data volume: `/System/Volumes/Data/Users/…` is `/Users/…`, compared as one
// place (FileSystemPlaceUtils), in any case.
export const DATA_VOLUME_FIRMLINK = /^\/system\/volumes\/data(?=\/|$)/i;

// What says a part of a path is not there yet: the place is compared as written from there on.
export const PLACE_ABSENT_CODES: readonly string[] = ['ENOENT', 'ENOTDIR'];

// What a value no rule of the settings refuses is answered.
export const NO_REFUSAL: Promise<null> = Promise.resolve(null);

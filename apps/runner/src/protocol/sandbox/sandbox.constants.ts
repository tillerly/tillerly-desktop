// The destinations a run keeps at most (D133): the Runner sends no more, the API takes no more,
// and the others are counted.
export const RUN_DESTINATIONS_MAX = 500;

// The largest count a run's report holds: its columns are PostgreSQL's `integer`.
export const SANDBOX_COUNT_MAX = 2_147_483_647;

// The folders a session was refused that a run keeps at most (D206): the Runner names a link, or the
// folders of code of its own list.
export const REFUSED_FOLDERS_MAX = 20;

// The longest path a refused folder holds: Linux's limit.
export const FOLDER_PATH_MAX = 4_096;

// The longest host name a destination holds: a DNS name's limit.
export const DESTINATION_HOST_MAX = 253;

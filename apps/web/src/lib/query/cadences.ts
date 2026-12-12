// How often each kind of data is read again while its page is open. The dashboard is live by
// polling; a hidden tab pauses it.
//
// What the member waits on for a few seconds: a session queued or running, a Runner just paired
// connecting (it connects within seconds of its pairing, D75), a Runner's answer the API awaits.
export const FAST_MS = 2_000;

// What the member watches as it is written: the log of a live session, a planner answering or the
// publisher publishing.
export const WATCHED_MS = 1_500;

// What moves while an agent works: slots, sessions, tickets, human actions, plans.
export const LIVE_MS = 5_000;

// What changes when the member or a check changes it: alerts, the repositories.
export const SLOW_MS = 15_000;

// What is read from a tracker or from the harness CLI, whose answers cost a call: once a minute.
export const REMOTE_MS = 60_000;

// What a dialog reads to decide on what is there now (who can take a plan, what keeps a member):
// read again whenever asked, and dropped once its reader unmounts with the closed dialog, so that an
// opening never shows the last answer.
export const READ_ON_OPEN = { staleTime: 0, gcTime: 0 } as const;

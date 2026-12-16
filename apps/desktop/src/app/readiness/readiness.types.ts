// Where this machine is, as the application repairs it (D205): getting ready — its Runner does not
// answer yet, or no longer —; repairing, its service installed again or its Runner paired again, once
// per failure; ready, its Runner online; or failed: it still does not answer.
export type Readiness = 'getting_ready' | 'repairing' | 'ready' | 'failed';

// What moves it: its Runner online, no longer online, silent for too long, or Try again.
export type ReadinessStep = 'answered' | 'silent' | 'late' | 'try_again';

// What the application reads of its Runner now: online; not to be waited for — its API away, nobody
// signed in, a command of the person's under way, sessions running —; or silent, which is counted.
export type Standing = 'answering' | 'held' | 'silent';

// What a repair does: the Runner paired; paired again in place of another control plane's pairing; its
// service installed; or written again and started, its variables kept.
export type Repair = 'pair' | 'pair_anew' | 'install' | 'write_again';

import type { JobRead, JobUnread } from './connection.interface';

// What reading a job's event came to: the job, or its run refused.
export type JobReading = JobRead | JobUnread;

// Why a job is not read whole: it names a folder by an id of another shape (D176), or it was
// written for a later Runner (D137).
export type JobUnreadKind = 'id' | 'later';

// Where the Runner's connection to its control plane is (D157): trying, its hello answered, the
// API unreachable, or told it was revoked. Not paired is its pairing's (RunnerPairingService.asked).
export type ConnectionState = 'connecting' | 'online' | 'offline' | 'revoked';

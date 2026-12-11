import { MINUTE_MS } from '../common/common.constants';
import {
  MEMBER_POLICY_CAPABILITY,
  PERMISSION_REQUESTS_CAPABILITY,
} from '../protocol/policies/policies.constants';
import type { RunnerCapability } from '../protocol/runs/remote-runner/remote-runner.types';
import type { ConnectionState } from './connection.types';

// After a connection fails, the Runner tries again after these delays, the last one repeated: a
// restart of the API in watch mode is noticed within a few seconds.
export const RECONNECT_DELAYS_MS: readonly number[] = [500, 1_000, 2_000, 3_000];

// The Runner removes the files a job left under <dataDir>/runs — a kill -9 of its process gives it no
// chance to — this often: they hold its credentials and its run token, and reading the folder costs
// nothing.
export const RUN_FILES_SWEEP_MS = 5 * MINUTE_MS;

// The Runner checks the harnesses on its machine and reads the plan usage this often while it is
// connected: the readiness the sessions start on, and the alerts of the usage.
export const RUNNER_REPORT_EVERY_MS = 5 * MINUTE_MS;

// Why a Runner forgets its credentials, as its log says it: "This Runner <reason>: …".
export const FORGOTTEN_BECAUSE = {
  revoked: 'was revoked',
  notPaired: 'holds a token the API knows of no Runner (re-keyed, or its rows gone)',
} as const;

// The mechanisms this Runner says in its hello it has (D137) — whatever wire 2 holds is taken for
// granted. A mechanism added after it (a harness, a git tool, a kind of access) adds its name here and
// in the protocol, so that the API turns off the feature that needs it for a member whose Runner is
// older: a member's Policy (D153); the Permission requests (D154): a Runner without it asks
// nothing, and is sent no answer.
export const RUNNER_CAPABILITIES: readonly RunnerCapability[] = [
  MEMBER_POLICY_CAPABILITY,
  PERMISSION_REQUESTS_CAPABILITY,
];

// Where the connection goes when the Runner tries again (D157): from online, connecting; offline stays
// offline until a hello is answered, so that the Runner app does not flicker every 3 s.
export const ON_ATTEMPT: Readonly<Record<ConnectionState, ConnectionState>> = {
  connecting: 'connecting',
  online: 'connecting',
  offline: 'offline',
  revoked: 'connecting',
};

// Where it goes when an attempt or a stream fails: offline, but a revocation, which is said as such.
export const ON_FAILURE: Readonly<Record<ConnectionState, ConnectionState>> = {
  connecting: 'offline',
  online: 'offline',
  offline: 'offline',
  revoked: 'revoked',
};

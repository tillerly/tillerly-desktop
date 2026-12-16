import type { DesktopUpdate } from '../../src/bridge/bridge.types';
import { NO_UPDATE } from '../../src/app/runner-app.constants';
import type { RunnerStatus } from '@tillerly/runner/protocol/control/control.types';
import type { AppFacts, AppIdentity } from '../../src/app/runner-app.interface';
import type { ServiceReport } from '../../src/service/service.types';

// What the Runner app knows, as a test states it: a machine paired with acme's control plane, its
// service installed and running, the Runner online with no session, the app 0.3.0.
export const IDENTITY: AppIdentity = {
  name: 'bea-macbook',
  version: '0.3.0',
  dataDir: '/Users/bea/.tillerly',
};
export const CONTROL_PLANE = 'https://tillerly.acme.example';

// The pairing forgotten: a machine revoked, or unpaired by Pair again….
export const reportOf = (
  installed: boolean,
  enabled: boolean,
  paired: boolean,
  pairingForgotten = false,
): ServiceReport => ({
  installed,
  enabled,
  running: installed && enabled,
  logs: '/Users/bea/Library/Logs/tillerly-runner.log',
  dataDir: '/Users/bea/.tillerly',
  variables: ['HTTPS_PROXY'],
  paired,
  controlPlane: paired ? CONTROL_PLANE : null,
  pairedAt: paired ? '2026-10-24T09:00:00.000Z' : null,
  pairingForgotten,
});

export const statusOf = (
  connection: RunnerStatus['connection'],
  tickets: readonly string[][] = [],
  pairing: RunnerStatus['pairing'] = null,
  asking: RunnerStatus['asking'] = [],
  confirmed: RunnerStatus['confirmed'] = [],
): RunnerStatus => ({
  connection,
  controlPlane: CONTROL_PLANE,
  name: 'bea-macbook',
  version: '0.3.0',
  pid: 4242,
  sessions: tickets.map((keys, index) => ({
    runId: `run-${index}`,
    tickets: Array.from(keys),
    tenant: null,
  })),
  pairing,
  asking,
  confirmed,
});

export interface FactsOptions {
  status?: RunnerStatus | null;
  service?: ServiceReport | null;
  busy?: AppFacts['busy'];
  update?: DesktopUpdate;
  failure?: AppFacts['failure'];
  signIn?: AppFacts['signIn'];
  // None known: this machine's API not answering yet.
  controlPlane?: string | null;
  // This machine's own API, and where the machine is (D205): another's control plane unless a test says.
  here?: boolean;
  readiness?: AppFacts['readiness'];
  // Whether the person's sessions are paused; not known unless a test says.
  paused?: boolean;
}

// The facts, those not named those of a machine online.
export const factsOf = (options: FactsOptions = {}): AppFacts => ({
  status: options.status === undefined ? statusOf('online') : options.status,
  service: options.service === undefined ? reportOf(true, true, true) : options.service,
  busy: options.busy ?? null,
  update: options.update ?? NO_UPDATE,
  failure: options.failure ?? null,
  controlPlane: options.controlPlane === undefined ? CONTROL_PLANE : options.controlPlane,
  here: options.here ?? false,
  readiness: options.readiness ?? 'getting_ready',
  paused: options.paused ?? null,
  mutes: { muted: [], problem: null },
  signIn: options.signIn ?? {
    signedIn: true,
    keeping: 'keychain',
    approval: 'waiting',
    otherMachine: null,
    reason: null,
  },
});

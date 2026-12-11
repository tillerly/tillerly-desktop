import type { RunnerPresence } from '@tillerly/contracts/runners/runners.types';
import { RUNNER_ON_ANOTHER_MACHINE } from '@tillerly/contracts/runners/runners.constants';
import {
  API_PREFIX,
  RUNNER_KEEPALIVE_MS,
  RUNNER_PATH,
  RUNNER_ROUTES,
} from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import { EVENT_STREAM_TYPE } from '../http/http.constants';
import { RUN_PARAM } from '../runs/runs.constants';
import { ACME_TENANT, EXAMPLE_PERSON } from '../world/world.constants';
import type { ExampleWaiting } from './runner.interface';

// Where a Runner's routes are (/api/runner), and a run's reports under them (/runs/:id/<report>).
export const RUNNER_BASE = `/${API_PREFIX}/${RUNNER_PATH}`;
export const RUN_REPORT_PATH = `${RUNNER_BASE}/${RUNNER_ROUTES.runs}/:${RUN_PARAM}`;

// The refusals of the Runner's wire the fake answers, by the API's codes.
export const RUNNER_CODES = {
  // A second stream of a person's Runner while one is open (RunnerAlreadyConnected, 409).
  alreadyConnected: 'RUNNER_ALREADY_CONNECTED',
  // A pairing a Runner asks about that is gone (PairingExpired, 401).
  pairingExpired: 'PAIRING_EXPIRED',
  // A person with no Runner paired (NoRunnerPaired, 404).
  noRunner: 'NO_RUNNER_PAIRED',
  // Another machine of the person's is paired, and the approval did not say to replace it: its
  // body names the machine, when it was last seen, and its running sessions.
  onAnotherMachine: RUNNER_ON_ANOTHER_MACHINE,
} as const;

// A paired Runner's state by whether it is connected and within its window of connecting, as
// the API's RunnerWaitUtils derives it.
export const PRESENCES: Record<`${boolean}:${boolean}`, RunnerPresence> = {
  'true:true': 'online',
  'true:false': 'online',
  'false:true': 'connecting',
  'false:false': 'offline',
};

export const RUNNER_MESSAGES = {
  alreadyConnected: 'Another process of this Runner is connected',
  pairingExpired: 'This pairing expired: ask for a new one',
  noRunner: 'You have no Runner paired',
  // As the API words it (RunnerOnAnotherMachine).
  onAnotherMachine: (machine: string, runningSessions: number): string =>
    `Your Runner on ${machine} is paired. Pairing this one moves your sessions here, and the ${runningSessions} running there stop.`,
  revoked: 'This Runner was revoked: pair it again from Settings › Runner',
  codeRefused: 'This code is unknown or expired: enter the one your Runner prints now',
} as const;

// The stream's keep-alive, a comment line as the API writes it (RUNNER_KEEPALIVE_MS): a silent
// stream is a dead one to the Runner.
export const KEEPALIVE_COMMENT = ': keep-alive\n\n';
export const KEEPALIVE_EVERY_MS = RUNNER_KEEPALIVE_MS;

// What waits for each person when their Runner app opens its stream (D161), by their user's id, a
// summary per tenant: for the example person, in Acme, the Permission request of the resolver's
// session and the question of the one that stopped; for anyone else, nothing.
export const EXAMPLE_WAITING: ReadonlyMap<string, readonly ExampleWaiting[]> = new Map([
  [EXAMPLE_PERSON.id, [{ tenantId: ACME_TENANT.id, count: 2 }]],
]);

// The dashboard's pages a notification opens: Work, and a run's page.
export const WORK_PAGE_PATH = '/work';
export const RUN_PAGE_PATH = '/runs/';

// The headers of a stream of Server-Sent Events.
export const STREAM_HEADERS = {
  'Content-Type': EVENT_STREAM_TYPE,
  'Cache-Control': 'no-cache',
  Connection: 'keep-alive',
} as const;

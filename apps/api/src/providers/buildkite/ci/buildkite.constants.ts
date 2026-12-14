import type { CatalogueConnector } from '../../../connectors/connectors.interface';
import type { BuildState } from '../../../connectors/ci/ci.types';

export const BUILDKITE_CONNECTOR_KEY = 'buildkite';
// Buildkite's name, as a member reads it: its connector's and its failures' (D196).
export const BUILDKITE_NAME = 'Buildkite';
// Buildkite's pipelines, in a repository.
export const BUILDKITE_CONFIG_FILES: readonly string[] = ['.buildkite/'];
// More builds on one commit than this are not expected: one per pipeline, and their rebuilds.
export const BUILDKITE_PAGE_SIZE = 100;

// A Buildkite build state, as a build state of the service. A blocked build waits for a human at a
// block step, after its steps passed. A state missing here (skipped, not_run) is not a build of the
// commit that counts, and is left out.
export const BUILDKITE_STATES: ReadonlyMap<string, BuildState> = new Map([
  ['creating', 'running'],
  ['scheduled', 'running'],
  ['running', 'running'],
  ['waiting', 'running'],
  ['canceling', 'running'],
  ['blocked', 'passed'],
  ['passed', 'passed'],
  ['failed', 'failed'],
  ['failing', 'failed'],
  ['waiting_failed', 'failed'],
  ['canceled', 'cancelled'],
]);

// The states of a Buildkite job that mean it failed: a Fix the build session reads the logs of these
// (D163). A job in another state (passed, running) is left out of the failed jobs.
export const BUILDKITE_FAILED_JOB_STATES: ReadonlySet<string> = new Set([
  'failed',
  'broken',
  'timed_out',
]);

// The types of a Buildkite job that run a command and have a log: a `script` job. Other types (a
// `waiter`, a `manual` block, a `trigger`) have none, and are not among the failed jobs (D163).
export const BUILDKITE_LOG_JOB_TYPES: ReadonlySet<string> = new Set(['script']);

// The host of a Buildkite build link, by which the log reader knows a build is Buildkite's (D163);
// the API's host is another (`api.buildkite.com`), set on the connector.
export const BUILDKITE_HOST = 'buildkite.com';

// A Buildkite build link, `https://buildkite.com/<org>/<pipeline-slug>/builds/<number>`: its pipeline
// slug and build number, which the REST API reads the build's jobs by (D163). The organization is in
// the connector's URL, so it is not read here.
export const BUILDKITE_BUILD_URL = /\/([^/]+)\/builds\/(\d+)(?:[/?#]|$)/;

// What Buildkite answers a suffix Range on an empty log: 416, as its REST API documents it. The log
// reader answers it as an empty log, not a failure (D163).
export const BUILDKITE_EMPTY_LOG_STATUSES: readonly number[] = [416];

// Buildkite's API, read by this service: the CI provider of the builds the Builder follows, and the
// logs a Fix the build session reads over REST (D163). Its URL names the organization, so it is
// edited on its card.
export const BUILDKITE_CONNECTOR: CatalogueConnector = {
  defaults: {
    key: BUILDKITE_CONNECTOR_KEY,
    name: BUILDKITE_NAME,
    description:
      'The Builder reads the builds of your pull requests through this service, read-only, and a Fix the build session reads the logs of a red build through it. Create an API access token with the read_builds and read_build_logs scopes, and set the URL to https://api.buildkite.com/v2/organizations/<your organization slug>.',
    kind: 'api',
    authMode: 'credential',
    authScheme: 'bearer',
    url: null,
    harnessServerName: null,
    tracker: null,
    minimumTools: null,
  },
  guidance: {
    credentialHelp: 'buildkite',
    harnessHelp: null,
    apiUrlExample: 'buildkite',
    ticketsKey: null,
  },
  group: 'ci',
  agentMcp: null,
};

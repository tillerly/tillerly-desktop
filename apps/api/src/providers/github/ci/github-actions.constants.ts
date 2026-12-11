import type { BuildState } from '../../../connectors/ci/ci.types';

// The tools of GitHub's MCP server, in its actions toolset, a Fix the build session is granted:
// those that read a run, its jobs and their logs. actions_run_trigger, which runs a workflow again, is
// not among them.
export const GITHUB_ACTIONS_TOOLS: readonly string[] = [
  'actions_list',
  'actions_get',
  'get_job_logs',
];

// More runs on one commit than this are not expected: one per workflow and event, and their reruns.
export const GITHUB_RUNS_PAGE = 100;

// A workflow run's conclusion, once completed, else its status, as a build state of the service.
// A run waiting for an environment's approval passed its checks, as Buildkite's blocked build.
// A state missing here (skipped, stale, action_required: a fork's run never started) is not a build of
// the commit that counts, and is left out.
export const GITHUB_RUN_STATES: ReadonlyMap<string, BuildState> = new Map([
  ['queued', 'running'],
  ['requested', 'running'],
  ['pending', 'running'],
  ['in_progress', 'running'],
  ['waiting', 'passed'],
  ['success', 'passed'],
  ['neutral', 'passed'],
  ['failure', 'failed'],
  ['timed_out', 'failed'],
  ['startup_failure', 'failed'],
  ['cancelled', 'cancelled'],
]);

// What a refusal of the runs' read means for the token, by its status: what the connection test says
// is missing.
export const GITHUB_ACTIONS_REFUSALS: Readonly<Record<number, string>> = {
  403: ": reading workflow runs needs the token's Actions read-only permission",
  404: ': the repository is not among those the token reads',
};

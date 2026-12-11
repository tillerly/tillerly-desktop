import type { BuildState } from '../../../connectors/ci/ci.types';

// The tools of GitLab's MCP server, in its `ci` toolset, a Fix the build session is granted:
// those that read a pipeline, its jobs and a job's log (`get_job` with `include: ["log"]`).
// `save_pipeline`, which runs, retries or cancels a pipeline, `save_pipeline_job`, which plays a
// manual job — a deploy, maybe —, and `manage_pipeline`, which deletes one, are never among them.
export const GITLAB_PIPELINE_TOOLS: readonly string[] = [
  'list_pipelines',
  'get_pipeline',
  'get_job',
];

// More pipelines on one commit than this are not expected: one per source, and their reruns.
export const GITLAB_PIPELINES_PAGE = 100;

// A pipeline's status as a build state of the service. A pipeline waiting for a manual job
// passed its checks, as Buildkite's blocked build; one being cancelled is still running, as
// Buildkite's canceling build, until GitLab says it is cancelled. A status missing here (skipped: no
// job ran) is not a build of the commit that counts, and is left out.
export const GITLAB_PIPELINE_STATES: ReadonlyMap<string, BuildState> = new Map([
  ['created', 'running'],
  ['waiting_for_resource', 'running'],
  ['preparing', 'running'],
  ['waiting_for_callback', 'running'],
  ['pending', 'running'],
  ['running', 'running'],
  ['scheduled', 'running'],
  ['canceling', 'running'],
  ['success', 'passed'],
  ['manual', 'passed'],
  ['failed', 'failed'],
  ['canceled', 'cancelled'],
]);

// What a 403 on the pipelines means for the token: what the connection test says is missing.
export const GITLAB_PIPELINES_FORBIDDEN =
  ': reading pipelines needs the token’s read on pipelines and jobs';

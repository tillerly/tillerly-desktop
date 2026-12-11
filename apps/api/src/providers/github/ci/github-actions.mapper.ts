import { Injectable } from '@nestjs/common';
import type { CiBuild } from '../../../connectors/ci/ci.interface';
import type { BuildState } from '../../../connectors/ci/ci.types';
import type { GitHubWorkflowRun } from './github-actions.types';

// A workflow run, as the rest of the service reads a build: its workflow's file is the pipeline
// — the same for every run of the workflow, whatever its run's name —, and a rerun is the same build,
// its row updated.
@Injectable()
export class GitHubActionsMapper {
  toBuild(run: GitHubWorkflowRun, state: BuildState): CiBuild {
    return {
      externalId: String(run.id),
      pipeline: run.path,
      number: run.run_number,
      commit: run.head_sha,
      state,
      webUrl: run.html_url,
      startedAt: run.run_started_at ? new Date(run.run_started_at) : null,
      finishedAt: run.conclusion ? new Date(run.updated_at) : null,
    };
  }
}

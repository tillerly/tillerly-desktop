import { Injectable } from '@nestjs/common';
import type { CiBuild, CiJob } from '../../../connectors/ci/ci.interface';
import type { BuildState } from '../../../connectors/ci/ci.types';
import type { BuildkiteBuildPayload, BuildkiteJobPayload } from './buildkite.types';

// What Buildkite answers, as the rest of the service reads a build.
@Injectable()
export class BuildkiteMapper {
  // A failed job, as the log tools read it (D163): its id reads its log, its name is for the agent.
  toJob(job: BuildkiteJobPayload): CiJob {
    return { id: job.id, name: job.name ?? job.id };
  }

  toBuild(build: BuildkiteBuildPayload, state: BuildState): CiBuild {
    return {
      externalId: build.id,
      pipeline: build.pipeline.name ?? build.pipeline.slug,
      number: build.number,
      commit: build.commit,
      state,
      webUrl: build.web_url,
      startedAt: build.started_at ? new Date(build.started_at) : null,
      finishedAt: build.finished_at ? new Date(build.finished_at) : null,
    };
  }
}

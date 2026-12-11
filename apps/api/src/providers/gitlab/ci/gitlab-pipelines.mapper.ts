import { Injectable } from '@nestjs/common';
import type { CiBuild } from '../../../connectors/ci/ci.interface';
import type { BuildState } from '../../../connectors/ci/ci.types';
import type { GitLabPipeline } from './gitlab-pipelines.types';

// A pipeline, as the rest of the service reads a build: what started it is the pipeline — a
// push's and a merge request's on one commit are two —, and its number in the project orders its
// reruns, so that a green one clears the red one before it.
@Injectable()
export class GitLabPipelinesMapper {
  toBuild(pipeline: GitLabPipeline, state: BuildState): CiBuild {
    return {
      externalId: String(pipeline.id),
      pipeline: pipeline.source,
      number: pipeline.iid,
      commit: pipeline.sha,
      state,
      webUrl: pipeline.web_url,
      startedAt: new Date(pipeline.created_at),
      finishedAt: state === 'running' ? null : new Date(pipeline.updated_at),
    };
  }
}

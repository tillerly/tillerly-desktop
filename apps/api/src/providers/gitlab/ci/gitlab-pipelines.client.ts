import { Injectable } from '@nestjs/common';
import { RepositoryUrlUtils } from '../../../common/utils/repository-url.utils';
import { CiProvider } from '../../../connectors/ci/ci-provider.port';
import type { CiBuild, CiBuildsQuery } from '../../../connectors/ci/ci.interface';
import { VendorConnections } from '../../../connectors/vendors/vendor-connections.port';
import type { OwnerRef } from '../../../tenancy/tenancy.interface';
import {
  GITLAB_CI_CONFIG_FILES,
  GITLAB_CONNECTOR_KEY,
  GITLAB_FORBIDDEN_STATUS,
  GITLAB_REFUSED_STATUSES,
  GITLAB_REMOTE,
} from '../gitlab.constants';
import type { GitLabErrorKind } from '../gitlab.interface';
import { GitLabApiUtils } from '../utils/gitlab-api.utils';
import {
  GITLAB_PIPELINES_FORBIDDEN,
  GITLAB_PIPELINES_PAGE,
  GITLAB_PIPELINE_STATES,
  GITLAB_PIPELINE_TOOLS,
} from './gitlab-pipelines.constants';
import { GitLabPipelinesError } from './gitlab-pipelines.errors';
import { GitLabPipelinesMapper } from './gitlab-pipelines.mapper';
import { pipelinesSchema } from './gitlab-pipelines.validators';

// The third CiProvider (D162): GitLab CI's pipelines on a commit, read-only over REST with the
// member's one GitLab token, and the read tools of GitLab's MCP server's `ci` toolset a
// Fix the build session reads a red pipeline's jobs and logs with.
@Injectable()
export class GitLabPipelinesClient extends CiProvider {
  readonly connectorKey = GITLAB_CONNECTOR_KEY;
  readonly mcp = { connectorKey: GITLAB_CONNECTOR_KEY, tools: GITLAB_PIPELINE_TOOLS };
  readonly configFiles = GITLAB_CI_CONFIG_FILES;
  readonly refusedStatuses = GITLAB_REFUSED_STATUSES;
  // Its failures are the CI's, with what a 403 means for the token.
  private readonly errors: GitLabErrorKind = {
    of: (message, status) => new GitLabPipelinesError(`${message}${this.needOf(status)}`, status),
  };

  constructor(
    private readonly connections: VendorConnections,
    private readonly api: GitLabApiUtils,
    private readonly mapper: GitLabPipelinesMapper,
    private readonly repositories: RepositoryUrlUtils,
  ) {
    super();
  }

  async isConfigured(owner: OwnerRef): Promise<boolean> {
    const connector = await this.connections.presenceOf(owner, GITLAB_CONNECTOR_KEY);
    return Boolean(connector?.hasCredential);
  }

  // The pipelines of the commit in the project its remote names on gitlab.com; a remote of another
  // host asks GitLab nothing.
  async buildsOf(owner: OwnerRef, { commit, repositoryUrl }: CiBuildsQuery): Promise<CiBuild[]> {
    const project = this.repositories.pathOn(repositoryUrl, GITLAB_REMOTE);
    return project ? this.pipelinesOf(owner, project, commit) : [];
  }

  // The connection test: the token reads the pipelines of a project of the member's on GitLab; with
  // none enabled yet, there is nothing to read them of.
  async checkAccess(owner: OwnerRef, project: string | null): Promise<string> {
    return project
      ? this.checkPipelines(owner, project)
      : 'No enabled project on GitLab to read the pipelines of yet';
  }

  private async checkPipelines(owner: OwnerRef, project: string): Promise<string> {
    await this.api.get(
      owner,
      `${this.pathOf(project)}/pipelines?per_page=1`,
      pipelinesSchema,
      this.errors,
    );
    return `Can read the pipelines of ${project}`;
  }

  private async pipelinesOf(owner: OwnerRef, project: string, commit: string): Promise<CiBuild[]> {
    const pipelines = await this.api.get(
      owner,
      `${this.pathOf(project)}/pipelines?sha=${encodeURIComponent(commit)}&per_page=${GITLAB_PIPELINES_PAGE}`,
      pipelinesSchema,
      this.errors,
    );
    return pipelines.flatMap((pipeline) => {
      const state = GITLAB_PIPELINE_STATES.get(pipeline.status);
      return state ? [this.mapper.toBuild(pipeline, state)] : [];
    });
  }

  // What a refusal of the pipelines' read says the token lacks: only a 403 names a permission.
  private needOf(status: number | undefined): string {
    return status === GITLAB_FORBIDDEN_STATUS ? GITLAB_PIPELINES_FORBIDDEN : '';
  }

  // projects/<path>, the project's whole path encoded as one segment.
  private pathOf(project: string): string {
    return `projects/${this.api.projectIdOf(project)}`;
  }
}

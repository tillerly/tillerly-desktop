import { Injectable } from '@nestjs/common';
import { CiProvider } from '../../../connectors/ci/ci-provider.port';
import type { CiBuild, CiBuildsQuery } from '../../../connectors/ci/ci.interface';
import { VendorConnections } from '../../../connectors/vendors/vendor-connections.port';
import type { OwnerRef } from '../../../tenancy/tenancy.interface';
import {
  GITHUB_CI_CONFIG_FILES,
  GITHUB_CONNECTOR_KEY,
  GITHUB_REFUSED_STATUSES,
  GITHUB_REMOTE,
} from '../github.constants';
import type { GitHubErrorKind } from '../github.interface';
import { GitHubApiUtils } from '../utils/github-api.utils';
import { RepositoryUrlUtils } from '../../../common/utils/repository-url.utils';
import {
  GITHUB_ACTIONS_REFUSALS,
  GITHUB_ACTIONS_TOOLS,
  GITHUB_RUNS_PAGE,
  GITHUB_RUN_STATES,
} from './github-actions.constants';
import { GitHubActionsError } from './github-actions.errors';
import { GitHubActionsMapper } from './github-actions.mapper';
import { workflowRunsSchema } from './github-actions.validators';

// The second CiProvider (D129): GitHub Actions' workflow runs on a commit, read-only over
// REST with the member's one GitHub token, and the read tools of GitHub's MCP server a Fix the
// build session reads a red run's jobs and logs with.
@Injectable()
export class GitHubActionsClient extends CiProvider {
  readonly connectorKey = GITHUB_CONNECTOR_KEY;
  readonly mcp = { connectorKey: GITHUB_CONNECTOR_KEY, tools: GITHUB_ACTIONS_TOOLS };
  readonly configFiles = GITHUB_CI_CONFIG_FILES;
  readonly refusedStatuses = GITHUB_REFUSED_STATUSES;
  // Its failures are the CI's, with what a refusal means for the token.
  private readonly errors: GitHubErrorKind = {
    of: (message, status) =>
      new GitHubActionsError(`${message}${GITHUB_ACTIONS_REFUSALS[status ?? 0] ?? ''}`, status),
  };

  constructor(
    private readonly connections: VendorConnections,
    private readonly api: GitHubApiUtils,
    private readonly mapper: GitHubActionsMapper,
    private readonly repositories: RepositoryUrlUtils,
  ) {
    super();
  }

  async isConfigured(owner: OwnerRef): Promise<boolean> {
    const connector = await this.connections.presenceOf(owner, GITHUB_CONNECTOR_KEY);
    return Boolean(connector?.hasCredential);
  }

  // The runs of the commit in the repository its remote names on github.com; a remote of another host
  // asks GitHub nothing.
  async buildsOf(owner: OwnerRef, { commit, repositoryUrl }: CiBuildsQuery): Promise<CiBuild[]> {
    const repository = this.repositories.pathOn(repositoryUrl, GITHUB_REMOTE);
    return repository ? this.runsOf(owner, repository, commit) : [];
  }

  // The connection test: the token reads the workflow runs of a repository of the member's projects
  // on GitHub; with none enabled yet, there is nothing to read them of.
  async checkAccess(owner: OwnerRef, repository: string | null): Promise<string> {
    return repository
      ? this.checkRuns(owner, repository)
      : 'No enabled project on GitHub to read the workflow runs of yet';
  }

  private async checkRuns(owner: OwnerRef, repository: string): Promise<string> {
    await this.api.get(
      owner,
      `${this.pathOf(repository)}/actions/runs?per_page=1`,
      workflowRunsSchema,
      this.errors,
    );
    return `Can read the workflow runs of ${repository}`;
  }

  private async runsOf(owner: OwnerRef, repository: string, commit: string): Promise<CiBuild[]> {
    const { workflow_runs: runs } = await this.api.get(
      owner,
      `${this.pathOf(repository)}/actions/runs?head_sha=${encodeURIComponent(commit)}&per_page=${GITHUB_RUNS_PAGE}`,
      workflowRunsSchema,
      this.errors,
    );
    return runs.flatMap((run) => {
      const state = GITHUB_RUN_STATES.get(run.conclusion ?? run.status ?? '');
      return state ? [this.mapper.toBuild(run, state)] : [];
    });
  }

  // repos/<owner>/<name>, each part encoded.
  private pathOf(repository: string): string {
    return ['repos'].concat(repository.split('/').map(encodeURIComponent)).join('/');
  }
}

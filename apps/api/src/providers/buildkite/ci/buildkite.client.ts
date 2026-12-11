import { Injectable } from '@nestjs/common';
import type { z } from 'zod';
import { CiProvider } from '../../../connectors/ci/ci-provider.port';
import type { CiBuild, CiBuildsQuery } from '../../../connectors/ci/ci.interface';
import type { VendorFailures } from '../../../connectors/vendors/vendors.interface';
import { CiError } from '../../../connectors/ci/ci.errors';
import { RepositoryUrlUtils } from '../../../common/utils/repository-url.utils';
import {
  BUILDKITE_CONFIG_FILES,
  BUILDKITE_CONNECTOR_KEY,
  BUILDKITE_PAGE_SIZE,
  BUILDKITE_STATES,
} from './buildkite.constants';
import { BuildkiteConnectionUtils } from './utils/buildkite-connection.utils';
import { BuildkiteMapper } from './buildkite.mapper';
import { buildkiteAnyAnswerSchema, buildkiteBuildsSchema } from './buildkite.validators';
import type { OwnerRef } from '../../../tenancy/tenancy.interface';
import { VendorHttpUtils } from '../../../connectors/vendors/vendor-http.utils';

// The Buildkite REST API, read-only, with the stored token (the `read_builds` scope reads the builds;
// `read_build_logs` reads a job's log, through BuildkiteLogReader, D163). The connector's URL names
// the organization: https://api.buildkite.com/v2/organizations/<slug>. Its logs are read over REST, so
// it has no vendor MCP server (`mcp` null).
@Injectable()
export class BuildkiteClient extends CiProvider {
  readonly connectorKey = BUILDKITE_CONNECTOR_KEY;
  readonly mcp = null;
  readonly configFiles = BUILDKITE_CONFIG_FILES;

  constructor(
    private readonly connection: BuildkiteConnectionUtils,
    private readonly mapper: BuildkiteMapper,
    private readonly repositories: RepositoryUrlUtils,
    private readonly http: VendorHttpUtils,
  ) {
    super();
  }

  async isConfigured(owner: OwnerRef): Promise<boolean> {
    return this.connection.isConfigured(owner);
  }

  // Every build of the organization on this commit, kept to the pipelines of the repository, and
  // to the states that count.
  async buildsOf(owner: OwnerRef, { commit, repositoryUrl }: CiBuildsQuery): Promise<CiBuild[]> {
    const builds = await this.get(
      owner,
      `builds?commit=${encodeURIComponent(commit)}&per_page=${BUILDKITE_PAGE_SIZE}`,
      buildkiteBuildsSchema,
    );
    return builds
      .filter(
        (build) =>
          build.pipeline.repository &&
          this.repositories.same(build.pipeline.repository, repositoryUrl),
      )
      .flatMap((build) => {
        const state = BUILDKITE_STATES.get(build.state);
        return state ? [this.mapper.toBuild(build, state)] : [];
      });
  }

  // The connection test: the token can read the builds of the organization, whatever the repository.
  async checkAccess(owner: OwnerRef, _repository: string | null): Promise<string> {
    await this.get(owner, 'builds?per_page=1', buildkiteAnyAnswerSchema);
    return 'Can read the builds of the organization';
  }

  private async get<T extends z.ZodType>(
    owner: OwnerRef,
    path: string,
    schema: T,
  ): Promise<z.infer<T>> {
    const { baseUrl, headers } = await this.connection.connect(owner);
    return this.http.json({
      url: `${baseUrl}/${path}`,
      headers,
      schema,
      failures: this.failuresOf(path),
    });
  }

  // What Buildkite's failures say, in its words: a refusal names the scope the token needs.
  private failuresOf(path: string): VendorFailures {
    return {
      unreachable: (cause) => new CiError(`Buildkite API not reachable: ${cause}`),
      answered: ({ status }) =>
        new CiError(
          this.http.isRefused(status)
            ? `Buildkite refused the token (${status}): it needs the read_builds scope on this organization`
            : `Buildkite answered ${status} for ${path}`,
          status,
        ),
    };
  }
}

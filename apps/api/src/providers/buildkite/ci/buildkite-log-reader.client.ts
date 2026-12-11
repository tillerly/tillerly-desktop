import { Injectable } from '@nestjs/common';
import { assertFound } from '../../../common/assert';
import { CiLogReader } from '../../../connectors/ci/ci-log-reader.port';
import { CiError } from '../../../connectors/ci/ci.errors';
import type {
  CiBuildRef,
  CiJob,
  CiJobRef,
  CiLog,
  CiLogTail,
} from '../../../connectors/ci/ci.interface';
import type { VendorFailures } from '../../../connectors/vendors/vendors.interface';
import { VendorHttpUtils } from '../../../connectors/vendors/vendor-http.utils';
import {
  BUILDKITE_BUILD_URL,
  BUILDKITE_CONNECTOR_KEY,
  BUILDKITE_EMPTY_LOG_STATUSES,
  BUILDKITE_FAILED_JOB_STATES,
  BUILDKITE_HOST,
  BUILDKITE_LOG_JOB_TYPES,
} from './buildkite.constants';
import type { BuildkiteBuildParts } from './buildkite.interface';
import { BuildkiteConnectionUtils } from './utils/buildkite-connection.utils';
import { BuildkiteMapper } from './buildkite.mapper';
import { buildkiteBuildJobsSchema } from './buildkite.validators';
import type { OwnerRef } from '../../../tenancy/tenancy.interface';

// Buildkite's logs over REST, for a Fix the build session (D163): the failed jobs of a build, read
// from the build endpoint, and the tail of one job's log, read from the job's log endpoint with the
// `read_build_logs` scope. The two tools of the workflow MCP server reach it through
// CiLogReadersService; GitHub and GitLab read their logs through their own MCP server.
@Injectable()
export class BuildkiteLogReader extends CiLogReader {
  readonly connectorKey = BUILDKITE_CONNECTOR_KEY;

  constructor(
    private readonly connection: BuildkiteConnectionUtils,
    private readonly mapper: BuildkiteMapper,
    private readonly http: VendorHttpUtils,
  ) {
    super();
  }

  owns(build: CiBuildRef): boolean {
    return this.hostOf(build.url) === BUILDKITE_HOST;
  }

  async failedJobsOf(owner: OwnerRef, build: CiBuildRef): Promise<CiJob[]> {
    const { pipeline, number } = this.partsOf(build.url);
    const { baseUrl, headers } = await this.connection.connect(owner);
    const { jobs } = await this.http.json({
      url: `${baseUrl}/pipelines/${encodeURIComponent(pipeline)}/builds/${number}`,
      headers,
      schema: buildkiteBuildJobsSchema,
      failures: this.failuresOf(`the jobs of build ${number}`),
    });
    return jobs
      .filter(
        (job) =>
          BUILDKITE_LOG_JOB_TYPES.has(job.type) && BUILDKITE_FAILED_JOB_STATES.has(job.state),
      )
      .map((job) => this.mapper.toJob(job));
  }

  // The tail of a job's log from the organization's job route, which needs no pipeline or build,
  // counted in bytes as the Range and Content-Range count them. An empty log is answered 416 to a
  // suffix Range, as Buildkite documents it: an empty log, not a failure.
  async logOf(owner: OwnerRef, job: CiJobRef, { bytes }: CiLogTail): Promise<CiLog> {
    const { baseUrl, headers } = await this.connection.connect(owner);
    const { tail, totalBytes } = await this.http.text({
      url: `${baseUrl}/jobs/${encodeURIComponent(job.id)}/log`,
      authHeaders: headers,
      accept: 'text/plain',
      tailBytes: bytes,
      emptyStatuses: BUILDKITE_EMPTY_LOG_STATUSES,
      failures: this.failuresOf(`the log of job ${job.id}`),
    });
    return {
      content: tail.toString('utf8'),
      bytes: tail.length,
      truncated: totalBytes > tail.length,
    };
  }

  private partsOf(url: string): BuildkiteBuildParts {
    const match = assertFound(BUILDKITE_BUILD_URL.exec(url), () => this.notABuild(url));
    return { pipeline: match[1], number: Number(match[2]) };
  }

  private hostOf(url: string): string | null {
    return URL.canParse(url) ? new URL(url).hostname : null;
  }

  private notABuild(url: string): CiError {
    return new CiError(`Not a Buildkite build link: ${url}`);
  }

  // What Buildkite's failures say, in its words: a refusal names the scopes the token needs.
  private failuresOf(what: string): VendorFailures {
    return {
      unreachable: (cause) => new CiError(`Buildkite API not reachable: ${cause}`),
      answered: ({ status }) =>
        new CiError(
          this.http.isRefused(status)
            ? `Buildkite refused the token (${status}): it needs the read_builds and read_build_logs scopes on this organization`
            : `Buildkite answered ${status} for ${what}`,
          status,
        ),
    };
  }
}

import type { CiBuildRef, CiJob, CiJobRef, CiLog, CiLogTail } from './ci.interface';
import type { OwnerRef } from '../../tenancy/tenancy.interface';

// What a Fix the build session reads a red build's logs with, over the CI's REST API rather than a
// vendor MCP server (D163). An adapter of a provider's folder; the core names no vendor. Only the
// providers whose MCP server is not used for logs have one — Buildkite today —, so a `CiProvider`
// may have none (`CiProvider.mcp` null then), and one that does registers under `CI_LOG_READERS` and
// is found by the build link it owns. The two tools of the workflow MCP server (`list_ci_jobs`,
// `read_ci_log`) reach it through `CiLogReadersService`.
export abstract class CiLogReader {
  // The connector whose credential reads (D31): the same `buildkite` connector the builds are read
  // with, its token carrying `read_build_logs` besides `read_builds`.
  abstract readonly connectorKey: string;

  // Whether this reader owns a build link — a build whose logs it can read. The service picks the
  // reader by it, so no agent names a provider.
  abstract owns(build: CiBuildRef): boolean;

  // The failed jobs of a build, by its link. Throws a `CiError` when the CI cannot be read.
  abstract failedJobsOf(owner: OwnerRef, build: CiBuildRef): Promise<CiJob[]>;

  // The tail of one job's log, by the build's link and the job's id. Throws a `CiError` when the CI
  // cannot be read.
  abstract logOf(owner: OwnerRef, job: CiJobRef, tail: CiLogTail): Promise<CiLog>;
}

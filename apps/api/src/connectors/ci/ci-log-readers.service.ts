import { Inject, Injectable } from '@nestjs/common';
import { assertFound } from '../../common/assert';
import { CI_LOG_READERS } from './ci.constants';
import { CiLogReader } from './ci-log-reader.port';
import { NoCiLogReader } from './ci.errors';
import type { CiBuildRef, CiJob, CiJobRef, CiLog, CiLogTail } from './ci.interface';
import type { OwnerRef } from '../../tenancy/tenancy.interface';

// How a Fix the build session reads a red build's logs over REST (D163): the reader that owns the
// build's link answers its failed jobs and each job's log. The reader is found by the link, so the
// workflow tools (`list_ci_jobs`, `read_ci_log`) and the agent name no vendor. A build no reader owns
// — a provider that reads its logs through its MCP server, or an unknown link — is refused.
@Injectable()
export class CiLogReadersService {
  constructor(@Inject(CI_LOG_READERS) private readonly readers: readonly CiLogReader[]) {}

  async failedJobsOf(owner: OwnerRef, build: CiBuildRef): Promise<CiJob[]> {
    return this.readerFor(build).failedJobsOf(owner, build);
  }

  async logOf(owner: OwnerRef, job: CiJobRef, tail: CiLogTail): Promise<CiLog> {
    return this.readerFor({ url: job.url }).logOf(owner, job, tail);
  }

  private readerFor(build: CiBuildRef): CiLogReader {
    return assertFound(
      this.readers.find((reader) => reader.owns(build)),
      () => new NoCiLogReader(build.url),
    );
  }
}

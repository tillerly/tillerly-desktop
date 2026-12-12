import { describe, expect, test } from 'vitest';
import { CiLogReader } from '../../src/connectors/ci/ci-log-reader.port';
import { CiLogReadersService } from '../../src/connectors/ci/ci-log-readers.service';
import type {
  CiBuildRef,
  CiJob,
  CiJobRef,
  CiLog,
  CiLogTail,
} from '../../src/connectors/ci/ci.interface';
import type { OwnerRef } from '../../src/tenancy/tenancy.interface';

// CiLogReadersService (D163): the reader that owns a build's link answers its failed jobs and a
// job's log; a build no reader owns refused CI_LOG_READER_NOT_FOUND.

const OWNER: OwnerRef = { tenantId: 'org-1', memberId: 'member-1' };

// A reader that owns the links of one host, answering fixed jobs and a fixed log for the test.
class FakeReader extends CiLogReader {
  readonly connectorKey = 'fake';
  constructor(
    private readonly host: string,
    private readonly jobs: CiJob[],
    private readonly log: CiLog,
  ) {
    super();
  }
  owns(build: CiBuildRef): boolean {
    try {
      return new URL(build.url).hostname === this.host;
    } catch {
      return false;
    }
  }
  failedJobsOf(_owner: OwnerRef, _build: CiBuildRef): Promise<CiJob[]> {
    return Promise.resolve(this.jobs);
  }
  logOf(_owner: OwnerRef, _job: CiJobRef, _tail: CiLogTail): Promise<CiLog> {
    return Promise.resolve(this.log);
  }
}

const buildkite = new FakeReader('buildkite.com', [{ id: 'j1', name: 'rspec' }], {
  content: 'bk log',
  bytes: 6,
  truncated: false,
});
const other = new FakeReader('other.ci', [{ id: 'x', name: 'x' }], {
  content: 'other',
  bytes: 5,
  truncated: false,
});
const readers = new CiLogReadersService([buildkite, other]);

describe('CiLogReadersService: the reader that owns a build link reads its logs (D163)', () => {
  test('Given a build the reader owns, when its failed jobs are asked, then that reader answers', async () => {
    expect(
      await readers.failedJobsOf(OWNER, { url: 'https://buildkite.com/acme/pay/builds/7' }),
    ).toEqual([{ id: 'j1', name: 'rspec' }]);
  });

  test('Given a job of a build the reader owns, when its log is asked, then that reader answers', async () => {
    expect(
      await readers.logOf(
        OWNER,
        { url: 'https://buildkite.com/acme/pay/builds/7', id: 'j1' },
        { bytes: 64 },
      ),
    ).toEqual({ content: 'bk log', bytes: 6, truncated: false });
  });

  test('Given a build no reader owns, when its logs are asked, then it is refused with CI_LOG_READER_NOT_FOUND', async () => {
    await expect(
      readers.failedJobsOf(OWNER, { url: 'https://github.com/acme/pay/actions/runs/7' }),
    ).rejects.toMatchObject({ code: 'CI_LOG_READER_NOT_FOUND' });
  });
});

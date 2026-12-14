import { afterEach, describe, expect, test, vi } from 'vitest';
import { BUILDKITE_STATES } from '../../src/providers/buildkite/ci/buildkite.constants';
import { BuildkiteMapper } from '../../src/providers/buildkite/ci/buildkite.mapper';
import { BuildkiteLogReader } from '../../src/providers/buildkite/ci/buildkite-log-reader.client';
import type { VendorConnections } from '../../src/connectors/vendors/vendor-connections.port';
import { BuildkiteConnectionUtils } from '../../src/providers/buildkite/ci/utils/buildkite-connection.utils';
import { BuildkiteFailureStrategy } from '../../src/providers/buildkite/ci/buildkite-failure.strategy';
import { VendorFailureSentencesUtils } from '../../src/connectors/vendors/utils/vendor-failure-sentences.utils';
import { VendorHttpUtils } from '../../src/connectors/vendors/vendor-http.utils';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import type { OwnerRef } from '../../src/tenancy/tenancy.interface';

// BuildkiteMapper's build and job, every state of BUILDKITE_STATES (a skipped build none), and
// BuildkiteLogReader (D163): the links it owns, a build's failed `script` jobs by its pipeline and
// number, a log's tail marked truncated or whole, counted in bytes and beginning on a character, an
// empty log (416) answered empty, a refused token naming the scopes it needs.
//
// The cut itself is vendor-http.spec.ts's. End to end, e2e/tests/buildkite.spec.ts: a red build of
// a pipeline declared on `ssh.bitbucket.org` fails the Builder's CI Step and offers Fix the build.

const mapper = new BuildkiteMapper();

const OWNER: OwnerRef = { tenantId: 'org-1', memberId: 'member-1' };

// A Buildkite connection on the organization `acme`, as the reader reads builds and logs through.
const connection = new BuildkiteConnectionUtils(
  {
    forUse: () =>
      Promise.resolve({
        name: 'Buildkite',
        url: 'https://api.buildkite.com/v2/organizations/acme',
        headers: { Authorization: 'Bearer token' },
      }),
  } as unknown as VendorConnections,
  new VendorFailureSentencesUtils(),
  new BuildkiteFailureStrategy(),
);

const logReader = (): BuildkiteLogReader =>
  new BuildkiteLogReader(
    connection,
    mapper,
    new VendorHttpUtils(new ErrorUtils(), new OptionalUtils()),
  );

describe('BuildkiteMapper.toBuild', () => {
  test('Given a build Buildkite answered, when it is mapped, then it is a build of the service', () => {
    // given
    const payload = {
      id: 'b-1',
      number: 42,
      state: 'passed',
      web_url: 'https://buildkite.com/acme/payments/builds/42',
      commit: 'abc123',
      started_at: '2026-10-02T10:00:00Z',
      finished_at: null,
      pipeline: {
        slug: 'payments',
        name: 'Payments',
        repository: 'git@bitbucket.org:acme/payments.git',
      },
    };

    // when
    const build = mapper.toBuild(payload, 'passed');

    // then
    expect(build).toEqual({
      externalId: 'b-1',
      pipeline: 'Payments',
      number: 42,
      commit: 'abc123',
      state: 'passed',
      webUrl: 'https://buildkite.com/acme/payments/builds/42',
      startedAt: new Date('2026-10-02T10:00:00Z'),
      finishedAt: null,
    });
  });
});

describe('BuildkiteMapper.toJob', () => {
  test('Given a job Buildkite answered, when it is mapped, then it is a failed job of the service, its name falling back to its id', () => {
    expect(mapper.toJob({ id: 'j-1', type: 'script', state: 'failed', name: 'rspec' })).toEqual({
      id: 'j-1',
      name: 'rspec',
    });
    expect(mapper.toJob({ id: 'j-2', type: 'script', state: 'failed', name: null })).toEqual({
      id: 'j-2',
      name: 'j-2',
    });
  });
});

describe('BuildkiteLogReader.owns', () => {
  test.each([
    ['a Buildkite build link', 'https://buildkite.com/acme/payments/builds/42', true],
    ['a GitHub run link', 'https://github.com/acme/payments/actions/runs/42', false],
    ['not a URL', 'builds/42', false],
  ])('Given %s, when asked if it owns it, then %s', (_case, url, owned) => {
    expect(logReader().owns({ url })).toBe(owned);
  });
});

describe('BuildkiteLogReader.failedJobsOf', () => {
  afterEach(() => vi.unstubAllGlobals());

  test("Given a build with jobs, when its failed jobs are asked, then only its failed script jobs are there, read by the build's pipeline and number", async () => {
    const fetch = vi.fn(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            jobs: [
              { id: 'j1', type: 'script', state: 'failed', name: 'rspec' },
              { id: 'j2', type: 'script', state: 'passed', name: 'lint' },
              { id: 'j3', type: 'waiter', state: 'failed', name: null },
              { id: 'j4', type: 'script', state: 'broken', name: 'build' },
            ],
          }),
          { status: 200 },
        ),
      ),
    );
    vi.stubGlobal('fetch', fetch);

    const jobs = await logReader().failedJobsOf(OWNER, {
      url: 'https://buildkite.com/acme/payments/builds/42',
    });

    expect(jobs).toEqual([
      { id: 'j1', name: 'rspec' },
      { id: 'j4', name: 'build' },
    ]);
    expect(fetch).toHaveBeenCalledWith(
      'https://api.buildkite.com/v2/organizations/acme/pipelines/payments/builds/42',
      expect.objectContaining({
        headers: { Authorization: 'Bearer token', Accept: 'application/json' },
      }),
    );
  });

  test('Given a link that is not a Buildkite build, when its failed jobs are asked, then it is refused', async () => {
    await expect(
      logReader().failedJobsOf(OWNER, { url: 'https://buildkite.com/acme' }),
    ).rejects.toThrow('Not a Buildkite build link');
  });
});

describe('BuildkiteLogReader.logOf', () => {
  afterEach(() => vi.unstubAllGlobals());

  test("Given a job whose log is longer than the tail, when its log is read, then the tail comes back marked truncated, from the job's log endpoint", async () => {
    const fetch = vi.fn(() =>
      Promise.resolve(
        new Response('the tail', { status: 206, headers: { 'Content-Range': 'bytes -8/5000' } }),
      ),
    );
    vi.stubGlobal('fetch', fetch);

    const log = await logReader().logOf(
      OWNER,
      { url: 'https://buildkite.com/acme/payments/builds/42', id: 'j1' },
      { bytes: 64 },
    );

    expect(log).toEqual({ content: 'the tail', bytes: 8, truncated: true });
    expect(fetch).toHaveBeenCalledWith(
      'https://api.buildkite.com/v2/organizations/acme/jobs/j1/log',
      expect.objectContaining({ method: 'GET' }),
    );
  });

  test('Given a log shorter than the tail, when it is read, then the whole log comes back not truncated', async () => {
    vi.stubGlobal('fetch', () => Promise.resolve(new Response('short log', { status: 200 })));

    const log = await logReader().logOf(
      OWNER,
      { url: 'https://buildkite.com/acme/payments/builds/42', id: 'j1' },
      { bytes: 64 },
    );

    expect(log).toEqual({ content: 'short log', bytes: 9, truncated: false });
  });

  test('Given a whole log of multi-byte characters, when it is read, then it is counted in bytes as Content-Range counts it, not truncated', async () => {
    // "✓ ok" is 6 bytes in UTF-8 and 4 characters.
    vi.stubGlobal('fetch', () =>
      Promise.resolve(
        new Response('✓ ok', { status: 206, headers: { 'Content-Range': 'bytes 0-5/6' } }),
      ),
    );

    const log = await logReader().logOf(
      OWNER,
      { url: 'https://buildkite.com/acme/payments/builds/42', id: 'j1' },
      { bytes: 64 },
    );

    expect(log).toEqual({ content: '✓ ok', bytes: 6, truncated: false });
  });

  test('Given a tail that cuts a character, when it is read, then its content begins on the next one and its bytes are those kept', async () => {
    vi.stubGlobal('fetch', () => Promise.resolve(new Response('first ✗ last', { status: 200 })));

    const log = await logReader().logOf(
      OWNER,
      { url: 'https://buildkite.com/acme/payments/builds/42', id: 'j1' },
      { bytes: 6 },
    );

    expect(log).toEqual({ content: ' last', bytes: 5, truncated: true });
  });

  test('Given a job whose log is empty, when it is read, then Buildkite’s 416 is an empty log, not a failure', async () => {
    vi.stubGlobal('fetch', () => Promise.resolve(new Response('', { status: 416 })));

    const log = await logReader().logOf(
      OWNER,
      { url: 'https://buildkite.com/acme/payments/builds/42', id: 'j1' },
      { bytes: 64 },
    );

    expect(log).toEqual({ content: '', bytes: 0, truncated: false });
  });

  test('Given a token Buildkite refuses, when a log is read, then the refusal names the scopes it needs', async () => {
    vi.stubGlobal('fetch', () => Promise.resolve(new Response('', { status: 403 })));

    await expect(
      logReader().logOf(
        OWNER,
        { url: 'https://buildkite.com/acme/payments/builds/42', id: 'j1' },
        { bytes: 64 },
      ),
    ).rejects.toThrow('read_build_logs');
  });
});

describe('BUILDKITE_STATES', () => {
  test('Given the states of Buildkite, when they are read, then each becomes a state of the service, and a skipped build none', () => {
    expect(BUILDKITE_STATES.get('scheduled')).toBe('running');
    expect(BUILDKITE_STATES.get('blocked')).toBe('passed');
    expect(BUILDKITE_STATES.get('failing')).toBe('failed');
    expect(BUILDKITE_STATES.get('canceled')).toBe('cancelled');
    expect(BUILDKITE_STATES.get('skipped')).toBeUndefined();
  });
});

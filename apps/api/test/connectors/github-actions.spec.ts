import { afterEach, describe, expect, test, vi } from 'vitest';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { RepositoryUrlUtils } from '../../src/common/utils/repository-url.utils';
import { JsonUtils } from '../../src/common/utils/json.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { CiError } from '../../src/connectors/ci/ci.errors';
import type { VendorConnections } from '../../src/connectors/vendors/vendor-connections.port';
import { VendorHttpUtils } from '../../src/connectors/vendors/vendor-http.utils';
import { VendorFailureSentencesUtils } from '../../src/connectors/vendors/utils/vendor-failure-sentences.utils';
import { GitHubFailureStrategy } from '../../src/providers/github/github-failure.strategy';
import { GitHubActionsClient } from '../../src/providers/github/ci/github-actions.client';
import { GITHUB_RUN_STATES } from '../../src/providers/github/ci/github-actions.constants';
import { GitHubActionsMapper } from '../../src/providers/github/ci/github-actions.mapper';
import type { GitHubWorkflowRun } from '../../src/providers/github/ci/github-actions.types';
import { GitHubApiUtils } from '../../src/providers/github/utils/github-api.utils';
import { GitHubFailureUtils } from '../../src/providers/github/utils/github-failure.utils';
import { OWNER } from '../tenancy/owner-fixtures';

// GitHub Actions as a CI provider (D129): the workflow runs of a commit, read over REST with the
// member's one GitHub token, each a build in the service's words.
const connections = {
  forUse: () =>
    Promise.resolve({ name: 'GitHub', url: null, headers: { Authorization: 'Bearer stub' } }),
  presenceOf: () => Promise.resolve({ hasCredential: true, url: null }),
} as unknown as VendorConnections;
const client = new GitHubActionsClient(
  connections,
  new GitHubApiUtils(
    connections,
    new VendorHttpUtils(new ErrorUtils(), new OptionalUtils()),
    new GitHubFailureUtils(new JsonUtils()),
    new VendorFailureSentencesUtils(),
    new GitHubFailureStrategy(),
  ),
  new GitHubActionsMapper(),
  new RepositoryUrlUtils(),
);

const COMMIT = 'a'.repeat(40);

// A run of the workflow ci.yml on the commit, completed with its conclusion unless told otherwise.
const run = (
  id: number,
  status: string,
  conclusion: string | null,
  runNumber = id,
): GitHubWorkflowRun => ({
  id,
  path: '.github/workflows/ci.yml',
  run_number: runNumber,
  head_sha: COMMIT,
  status,
  conclusion,
  html_url: `https://github.com/acme/shop/actions/runs/${id}`,
  run_started_at: '2026-11-11T10:00:00Z',
  updated_at: '2026-11-11T10:05:00Z',
});

// GitHub answering every request with the status and body given.
const answering = (status: number, body: object, headers: Record<string, string> = {}) => {
  const fetch = vi.fn((_url: string, _init: RequestInit) =>
    Promise.resolve(new Response(JSON.stringify(body), { status, headers })),
  );
  vi.stubGlobal('fetch', fetch);
  return fetch;
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('GitHubActionsClient.buildsOf: the workflow runs of a commit, as builds', () => {
  test('Given a pull request’s head commit on a github.com repository, when its builds are read, then the runs of that commit are asked of the repository, and each that counts is a build, the skipped one left out', async () => {
    const fetch = answering(200, {
      workflow_runs: [
        run(11, 'completed', 'failure'),
        run(12, 'in_progress', null),
        run(13, 'completed', 'skipped'),
      ],
    });

    const builds = await client.buildsOf(OWNER, {
      commit: COMMIT,
      repositoryUrl: 'git@github.com:acme/shop.git',
    });

    expect(fetch.mock.calls[0]?.[0]).toBe(
      `https://api.github.com/repos/acme/shop/actions/runs?head_sha=${COMMIT}&per_page=100`,
    );
    expect(builds).toEqual([
      {
        externalId: '11',
        pipeline: '.github/workflows/ci.yml',
        number: 11,
        commit: COMMIT,
        state: 'failed',
        webUrl: 'https://github.com/acme/shop/actions/runs/11',
        startedAt: new Date('2026-11-11T10:00:00Z'),
        finishedAt: new Date('2026-11-11T10:05:00Z'),
      },
      {
        externalId: '12',
        pipeline: '.github/workflows/ci.yml',
        number: 12,
        commit: COMMIT,
        state: 'running',
        webUrl: 'https://github.com/acme/shop/actions/runs/12',
        startedAt: new Date('2026-11-11T10:00:00Z'),
        finishedAt: null,
      },
    ]);
  });

  test('Given a repository on another host, when its builds are read, then GitHub is asked nothing', async () => {
    const fetch = answering(200, { workflow_runs: [] });

    const builds = await client.buildsOf(OWNER, {
      commit: COMMIT,
      repositoryUrl: 'git@bitbucket.org:acme/shop.git',
    });

    expect(builds).toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
  });

  test('Given a token without Actions, when the runs are read, then the CI error says the permission it needs', async () => {
    answering(403, { message: 'Resource not accessible by personal access token' });

    const read = client.buildsOf(OWNER, {
      commit: COMMIT,
      repositoryUrl: 'https://github.com/acme/shop',
    });

    await expect(read).rejects.toThrow(CiError);
    await expect(read).rejects.toThrow(
      "GitHub refused the request (403): Resource not accessible by personal access token: reading workflow runs needs the token's Actions read-only permission",
    );
  });

  test('Given the rate limit reached, when the runs are read, then the error is a rate limit, status 429, never a refused token', async () => {
    answering(403, { message: 'API rate limit exceeded' }, { 'x-ratelimit-remaining': '0' });

    const read = client.buildsOf(OWNER, {
      commit: COMMIT,
      repositoryUrl: 'https://github.com/acme/shop',
    });

    await expect(read).rejects.toMatchObject({ status: 429 });
  });
});

describe('GitHubActionsClient.checkAccess: the connection test of the GitHub card’s token, for Actions', () => {
  test('Given an enabled project’s repository on GitHub, when the token is tested, then it reads one of its runs; with none, nothing is read', async () => {
    const fetch = answering(200, { workflow_runs: [] });

    await expect(client.checkAccess(OWNER, 'acme/shop')).resolves.toBe(
      'Can read the workflow runs of acme/shop',
    );
    await expect(client.checkAccess(OWNER, null)).resolves.toBe(
      'No enabled project on GitHub to read the workflow runs of yet',
    );
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      'https://api.github.com/repos/acme/shop/actions/runs?per_page=1',
    ]);
  });
});

describe('GITHUB_RUN_STATES: a run’s conclusion, else its status, as a build state', () => {
  test('Given the states of GitHub’s runs, when they are read, then each becomes a state of the service, a run waiting for an approval passed, and a skipped, stale or never started run none', () => {
    expect(GITHUB_RUN_STATES.get('queued')).toBe('running');
    expect(GITHUB_RUN_STATES.get('in_progress')).toBe('running');
    expect(GITHUB_RUN_STATES.get('waiting')).toBe('passed');
    expect(GITHUB_RUN_STATES.get('success')).toBe('passed');
    expect(GITHUB_RUN_STATES.get('neutral')).toBe('passed');
    expect(GITHUB_RUN_STATES.get('timed_out')).toBe('failed');
    expect(GITHUB_RUN_STATES.get('startup_failure')).toBe('failed');
    expect(GITHUB_RUN_STATES.get('cancelled')).toBe('cancelled');
    expect(GITHUB_RUN_STATES.get('skipped')).toBeUndefined();
    expect(GITHUB_RUN_STATES.get('stale')).toBeUndefined();
    expect(GITHUB_RUN_STATES.get('action_required')).toBeUndefined();
  });
});

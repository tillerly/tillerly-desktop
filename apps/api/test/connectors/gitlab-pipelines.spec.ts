import { afterEach, describe, expect, test, vi } from 'vitest';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { JsonUtils } from '../../src/common/utils/json.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { RepositoryUrlUtils } from '../../src/common/utils/repository-url.utils';
import { CiError } from '../../src/connectors/ci/ci.errors';
import type { VendorConnections } from '../../src/connectors/vendors/vendor-connections.port';
import { VendorHttpUtils } from '../../src/connectors/vendors/vendor-http.utils';
import { VendorFailureSentencesUtils } from '../../src/connectors/vendors/utils/vendor-failure-sentences.utils';
import { GitLabFailureStrategy } from '../../src/providers/gitlab/gitlab-failure.strategy';
import { GitLabPipelinesClient } from '../../src/providers/gitlab/ci/gitlab-pipelines.client';
import {
  GITLAB_PIPELINE_STATES,
  GITLAB_PIPELINE_TOOLS,
} from '../../src/providers/gitlab/ci/gitlab-pipelines.constants';
import { GitLabPipelinesMapper } from '../../src/providers/gitlab/ci/gitlab-pipelines.mapper';
import type { GitLabPipeline } from '../../src/providers/gitlab/ci/gitlab-pipelines.types';
import { GitLabApiUtils } from '../../src/providers/gitlab/utils/gitlab-api.utils';
import { GitLabFailureUtils } from '../../src/providers/gitlab/utils/gitlab-failure.utils';
import { OWNER } from '../tenancy/owner-fixtures';

// GitLab CI as a CI provider (D162): the pipelines of a commit, read over REST with the member's
// one GitLab token, each a build in the service's words.
const connections = {
  forUse: () =>
    Promise.resolve({ name: 'GitLab', url: null, headers: { Authorization: 'Bearer stub' } }),
  presenceOf: () => Promise.resolve({ hasCredential: true, url: null }),
} as unknown as VendorConnections;
const client = new GitLabPipelinesClient(
  connections,
  new GitLabApiUtils(
    connections,
    new VendorHttpUtils(new ErrorUtils(), new OptionalUtils()),
    new GitLabFailureUtils(new JsonUtils()),
    new VendorFailureSentencesUtils(),
    new GitLabFailureStrategy(),
  ),
  new GitLabPipelinesMapper(),
  new RepositoryUrlUtils(),
);

const COMMIT = 'a'.repeat(40);
const PROJECT = 'acme/platform/shop';

// A pipeline of the project on the commit, started by a push unless told otherwise.
const pipeline = (iid: number, status: string, source = 'push'): GitLabPipeline => ({
  id: 7000 + iid,
  iid,
  sha: COMMIT,
  status,
  source,
  web_url: `https://gitlab.com/${PROJECT}/-/pipelines/${7000 + iid}`,
  created_at: '2026-11-25T10:00:00Z',
  updated_at: '2026-11-25T10:05:00Z',
});

interface Answer {
  status: number;
  body: object;
}

// GitLab answering one request per answer given, in order: a request beyond them fails the test.
const answering = (answers: readonly Answer[]) => {
  const fetch = vi.fn((url: string, _init: RequestInit) => {
    const answer = answers.at(fetch.mock.calls.length - 1);
    if (answer === undefined) {
      throw new Error(`An unexpected request: ${url}`);
    }
    return Promise.resolve(new Response(JSON.stringify(answer.body), { status: answer.status }));
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('GitLabPipelinesClient.buildsOf: the pipelines of a commit, as builds', () => {
  test('Given a merge request’s head commit on a gitlab.com project of a nested group, when its builds are read, then the pipelines of that commit are asked of the project, each that counts a build whose pipeline is its source, the skipped one left out', async () => {
    const fetch = answering([
      {
        status: 200,
        body: [
          pipeline(3, 'failed', 'merge_request_event'),
          pipeline(2, 'running'),
          pipeline(1, 'skipped'),
        ],
      },
    ]);

    const builds = await client.buildsOf(OWNER, {
      commit: COMMIT,
      repositoryUrl: `git@gitlab.com:${PROJECT}.git`,
    });

    expect(fetch.mock.calls[0]?.[0]).toBe(
      `https://gitlab.com/api/v4/projects/acme%2Fplatform%2Fshop/pipelines?sha=${COMMIT}&per_page=100`,
    );
    expect(builds).toEqual([
      {
        externalId: '7003',
        pipeline: 'merge_request_event',
        number: 3,
        commit: COMMIT,
        state: 'failed',
        webUrl: `https://gitlab.com/${PROJECT}/-/pipelines/7003`,
        startedAt: new Date('2026-11-25T10:00:00Z'),
        finishedAt: new Date('2026-11-25T10:05:00Z'),
      },
      {
        externalId: '7002',
        pipeline: 'push',
        number: 2,
        commit: COMMIT,
        state: 'running',
        webUrl: `https://gitlab.com/${PROJECT}/-/pipelines/7002`,
        startedAt: new Date('2026-11-25T10:00:00Z'),
        finishedAt: null,
      },
    ]);
  });

  test('Given a remote on another host, or a gitlab.com group named after it, when its builds are read, then GitLab is asked only of its own project', async () => {
    const fetch = answering([{ status: 200, body: [] }]);

    await expect(
      client.buildsOf(OWNER, { commit: COMMIT, repositoryUrl: 'git@github.com:acme/shop.git' }),
    ).resolves.toEqual([]);
    await client.buildsOf(OWNER, {
      commit: COMMIT,
      repositoryUrl: 'https://gitlab.com/acme/github.com/shop.git',
    });

    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      `https://gitlab.com/api/v4/projects/acme%2Fgithub.com%2Fshop/pipelines?sha=${COMMIT}&per_page=100`,
    ]);
  });

  test('Given a token without read on pipelines, when they are read, then the CI error says the permission it needs', async () => {
    answering([{ status: 403, body: { message: '403 Forbidden' } }]);

    const read = client.buildsOf(OWNER, {
      commit: COMMIT,
      repositoryUrl: `https://gitlab.com/${PROJECT}`,
    });

    await expect(read).rejects.toThrow(CiError);
    await expect(read).rejects.toThrow(
      'GitLab refused the request (403): 403 Forbidden: reading pipelines needs the token’s read on pipelines and jobs',
    );
  });

  test('Given the rate limit reached, when the pipelines are read, then the error is a rate limit, status 429, never a refused token', async () => {
    answering([{ status: 429, body: { message: 'Retry later' } }]);

    const read = client.buildsOf(OWNER, {
      commit: COMMIT,
      repositoryUrl: `https://gitlab.com/${PROJECT}`,
    });

    await expect(read).rejects.toMatchObject({ status: 429 });
    await expect(read).rejects.not.toThrow('pipelines and jobs');
  });
});

describe('GitLabPipelinesClient.checkAccess: the connection test of the GitLab card’s token, for its pipelines', () => {
  test('Given an enabled project on GitLab, when the token is tested, then it reads one of its pipelines; with none, nothing is read', async () => {
    const fetch = answering([{ status: 200, body: [] }]);

    await expect(client.checkAccess(OWNER, PROJECT)).resolves.toBe(
      `Can read the pipelines of ${PROJECT}`,
    );
    await expect(client.checkAccess(OWNER, null)).resolves.toBe(
      'No enabled project on GitLab to read the pipelines of yet',
    );
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      'https://gitlab.com/api/v4/projects/acme%2Fplatform%2Fshop/pipelines?per_page=1',
    ]);
  });
});

describe('GitLabPipelinesClient.mcp: what a Fix the build session reads a red pipeline with', () => {
  test('Given the tools of GitLab’s ci toolset, when a session is granted them, then they read a pipeline, its jobs and a job’s log, and none runs, retries, cancels, plays or deletes', () => {
    expect(client.mcp).toEqual({ connectorKey: 'gitlab', tools: GITLAB_PIPELINE_TOOLS });
    expect(GITLAB_PIPELINE_TOOLS).toEqual(['list_pipelines', 'get_pipeline', 'get_job']);
  });
});

describe('GITLAB_PIPELINE_STATES: a pipeline’s status as a build state', () => {
  test('Given the statuses of GitLab’s pipelines, when they are read, then each becomes a state of the service, a pipeline waiting for a manual job passed, one being cancelled still running, as Buildkite’s, and a skipped one none', () => {
    const states = [
      'created',
      'waiting_for_resource',
      'preparing',
      'waiting_for_callback',
      'pending',
      'running',
      'scheduled',
      'success',
      'manual',
      'failed',
      'canceling',
      'canceled',
      'skipped',
    ].map((status) => [status, GITLAB_PIPELINE_STATES.get(status) ?? null]);

    expect(states).toEqual([
      ['created', 'running'],
      ['waiting_for_resource', 'running'],
      ['preparing', 'running'],
      ['waiting_for_callback', 'running'],
      ['pending', 'running'],
      ['running', 'running'],
      ['scheduled', 'running'],
      ['success', 'passed'],
      ['manual', 'passed'],
      ['failed', 'failed'],
      ['canceling', 'running'],
      ['canceled', 'cancelled'],
      ['skipped', null],
    ]);
  });
});

import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { FakeBitbucket } from './fake-bitbucket';
import { FakeBuildkite } from './fake-buildkite';
import { FakeGitHub } from './fake-github';
import { FakeGitLab } from './fake-gitlab';
import { FakeJira } from './fake-jira';
import { OpenReads } from './open-reads';
import { Revocations } from './revocations';
import {
  ANTHROPIC_ACCEPTED_KEY,
  ANTHROPIC_MODELS_PATH,
  BITBUCKET_PATH,
  BUILDKITE_PATH,
  CONTROL_PATH,
  DESKTOP_CLIENT_HEADER,
  DESKTOP_CLIENT_PREFIX,
  FAKE_DESKTOP_LATEST,
  GITHUB_PATH,
  GITLAB_GRAPHQL_PATH,
  GITLAB_MCP_PATH,
  GITLAB_PATH,
  JIRA_PATH,
  OUTDATED_CONTROL_PLANE_PATH,
  UPDATE_REQUIRED,
  UPDATES_PATH,
} from './vendors.constants';
import type {
  FakeAnswer,
  FakeBuild,
  FakeComment,
  FakeGitLabQuery,
  FakeJiraSearch,
  FakeMcpMessage,
  FakePipeline,
  FakePullRequest,
  FakeWorkflowRun,
} from './vendors.interface';

// The fake vendors' server, on 127.0.0.1 only: the vendors' APIs the stack's connectors point at, and
// the control the tests set them through (the tests run in other processes than this one).
export interface VendorsServer {
  close(): Promise<void>;
}

const bodyOf = async <T>(request: IncomingMessage): Promise<T> => {
  const chunks: Buffer[] = [];
  for await (const chunk of request) {
    chunks.push(Buffer.from(chunk));
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8')) as T;
};

// The feed's document of the latest version, as electron-builder writes it beside a release.
const FEED_YAML = [
  `version: ${FAKE_DESKTOP_LATEST}`,
  'files:',
  `  - url: Tillerly-${FAKE_DESKTOP_LATEST}.zip`,
  '    sha512: bm90LWEtcmVhbC1maWxl',
  '    size: 1',
  `path: Tillerly-${FAKE_DESKTOP_LATEST}.zip`,
  'sha512: bm90LWEtcmVhbC1maWxl',
  "releaseDate: '2026-12-01T00:00:00.000Z'",
  '',
].join('\n');

const send = (response: ServerResponse, { status, body, headers }: FakeAnswer): void => {
  for (const [name, value] of Object.entries(headers ?? {})) {
    response.setHeader(name, value);
  }
  response.writeHead(status, { 'Content-Type': 'application/json' });
  response.end(JSON.stringify(body));
};

// GitLab's MCP server (D166): its messages are POSTs, each a JSON-RPC message; it opens no stream for
// a GET.
const answerMcp = (
  gitlab: FakeGitLab,
  request: IncomingMessage,
  response: ServerResponse,
): void => {
  if (request.method !== 'POST') {
    send(response, { status: 405, body: {} });
    return;
  }
  bodyOf<FakeMcpMessage>(request).then(
    (message) => send(response, gitlab.answerMcp(message, request.headers.authorization)),
    (error: unknown) => send(response, { status: 400, body: { error: String(error) } }),
  );
};

// The version a request of Tillerly Desktop's main process names (`Tillerly-Client: desktop/<version>`),
// or null for a request that names none.
const desktopVersionOf = (request: IncomingMessage): string | null => {
  const client = request.headers[DESKTOP_CLIENT_HEADER];
  return typeof client === 'string' && client.startsWith(DESKTOP_CLIENT_PREFIX)
    ? client.slice(DESKTOP_CLIENT_PREFIX.length)
    : null;
};

// The control plane that no longer supports the Tillerly Desktop under test
// (OUTDATED_CONTROL_PLANE_PATH): a request naming a Tillerly Desktop is refused 426 UPDATE_REQUIRED
// with the version it named and the minimum, in the words of the API's desktopVersionMiddleware; a
// request naming none is no request of the application under test, refused 404.
const answerOutdated = (request: IncomingMessage, response: ServerResponse): void => {
  const version = desktopVersionOf(request);
  if (version === null) {
    send(response, { status: 404, body: { error: 'No Tillerly Desktop named' } });
    return;
  }
  send(response, {
    status: UPDATE_REQUIRED.status,
    body: {
      code: UPDATE_REQUIRED.code,
      message: `Tillerly Desktop ${version} is no longer supported: update it to ${FAKE_DESKTOP_LATEST} or newer`,
      version,
      minimum: FAKE_DESKTOP_LATEST,
    },
  });
};

export const startVendors = (port: number): Promise<VendorsServer> => {
  const openReads = new OpenReads();
  const bitbucket = new FakeBitbucket(openReads);
  const jira = new FakeJira();
  const github = new FakeGitHub(openReads);
  const gitlab = new FakeGitLab(openReads);
  const buildkite = new FakeBuildkite();
  const revocations = new Revocations();
  const controls: Record<string, (request: IncomingMessage) => Promise<void>> = {
    [`${CONTROL_PATH}/reset`]: async () => {
      bitbucket.reset();
      github.reset();
      gitlab.reset();
      buildkite.reset();
      openReads.reset();
      revocations.reset();
    },
    // A token every fake refuses from now on (Revocations).
    [`${CONTROL_PATH}/revoked`]: async (request) =>
      revocations.revoke((await bodyOf<{ token: string }>(request)).token),
    [`${CONTROL_PATH}/buildkite/builds`]: async (request) =>
      buildkite.putBuild(await bodyOf<FakeBuild>(request)),
    [`${CONTROL_PATH}/github/pull-requests`]: async (request) =>
      github.putPullRequest(await bodyOf<FakePullRequest>(request)),
    [`${CONTROL_PATH}/github/comments`]: async (request) =>
      github.addComment(await bodyOf<FakeComment>(request)),
    [`${CONTROL_PATH}/github/runs`]: async (request) =>
      github.putRun(await bodyOf<FakeWorkflowRun>(request)),
    [`${CONTROL_PATH}/gitlab/pull-requests`]: async (request) =>
      gitlab.putPullRequest(await bodyOf<FakePullRequest>(request)),
    [`${CONTROL_PATH}/gitlab/comments`]: async (request) =>
      gitlab.addComment(await bodyOf<FakeComment>(request)),
    [`${CONTROL_PATH}/gitlab/pipelines`]: async (request) =>
      gitlab.putPipeline(await bodyOf<FakePipeline>(request)),
    [`${CONTROL_PATH}/bitbucket/pull-requests`]: async (request) =>
      bitbucket.putPullRequest(await bodyOf<FakePullRequest>(request)),
    [`${CONTROL_PATH}/bitbucket/comments`]: async (request) =>
      bitbucket.addComment(await bodyOf<FakeComment>(request)),
  };
  const server = createServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://127.0.0.1');
    const control = request.method === 'POST' ? controls[url.pathname] : undefined;
    // The reads of the open pull requests answered so far (D192).
    if (request.method === 'GET' && url.pathname === `${CONTROL_PATH}/open-reads`) {
      send(response, { status: 200, body: openReads.list() });
      return;
    }
    if (control) {
      control(request).then(
        () => send(response, { status: 204, body: {} }),
        (error: unknown) => send(response, { status: 400, body: { error: String(error) } }),
      );
      return;
    }
    if (revocations.refuses(request.headers.authorization)) {
      send(response, { status: 401, body: { message: 'Bad credentials' } });
      return;
    }
    if (url.pathname.startsWith(BITBUCKET_PATH)) {
      send(
        response,
        bitbucket.answer(
          url.pathname.slice(BITBUCKET_PATH.length),
          url.searchParams,
          request.headers.authorization,
        ),
      );
      return;
    }
    if (url.pathname === GITLAB_GRAPHQL_PATH) {
      bodyOf<FakeGitLabQuery>(request).then(
        (read) => send(response, gitlab.answerQuery(read, request.headers.authorization)),
        (error: unknown) => send(response, { status: 400, body: { error: String(error) } }),
      );
      return;
    }
    if (url.pathname === GITLAB_MCP_PATH) {
      answerMcp(gitlab, request, response);
      return;
    }
    if (url.pathname.startsWith(GITLAB_PATH)) {
      send(
        response,
        gitlab.answer(
          url.pathname.slice(GITLAB_PATH.length),
          url.searchParams,
          request.headers.authorization,
        ),
      );
      return;
    }
    // Anthropic's list of models, read by the API to test an API key (D216): the key arrives as the
    // official SDK sends it, a bearer token.
    if (url.pathname === ANTHROPIC_MODELS_PATH) {
      const accepted = request.headers.authorization === `Bearer ${ANTHROPIC_ACCEPTED_KEY}`;
      send(
        response,
        accepted
          ? { status: 200, body: { data: [], has_more: false, first_id: null, last_id: null } }
          : {
              status: 401,
              body: {
                type: 'error',
                error: { type: 'authentication_error', message: 'invalid x-api-key' },
              },
            },
      );
      return;
    }
    // The feed of Tillerly Desktop's updates, as electron-updater reads it (D181): one version,
    // its file never downloaded by the spec.
    if (url.pathname.startsWith(UPDATES_PATH)) {
      response.writeHead(200, { 'Content-Type': 'text/yaml' });
      response.end(FEED_YAML);
      return;
    }
    if (url.pathname.startsWith(OUTDATED_CONTROL_PLANE_PATH)) {
      answerOutdated(request, response);
      return;
    }
    if (url.pathname.startsWith(BUILDKITE_PATH)) {
      send(
        response,
        buildkite.answer(
          url.pathname.slice(BUILDKITE_PATH.length),
          url.searchParams,
          request.headers.authorization,
        ),
      );
      return;
    }
    // GitHub's REST reads are GETs, with no body; its GraphQL queries are POSTs.
    if (url.pathname.startsWith(GITHUB_PATH) && request.method === 'GET') {
      send(
        response,
        github.answerRest(
          url.pathname.slice(GITHUB_PATH.length),
          url.searchParams,
          request.headers.authorization,
        ),
      );
      return;
    }
    if (url.pathname.startsWith(GITHUB_PATH)) {
      bodyOf<{ query?: string }>(request).then(
        (read) =>
          send(
            response,
            github.answer(
              url.pathname.slice(GITHUB_PATH.length),
              request.headers.authorization,
              read,
            ),
          ),
        (error: unknown) => send(response, { status: 400, body: { error: String(error) } }),
      );
      return;
    }
    if (url.pathname.startsWith(JIRA_PATH)) {
      const body =
        request.method === 'POST' ? bodyOf<FakeJiraSearch>(request) : Promise.resolve({});
      body.then(
        (read) =>
          send(
            response,
            jira.answer(
              request.method ?? 'GET',
              url.pathname.slice(JIRA_PATH.length),
              request.headers.authorization,
              read,
            ),
          ),
        (error: unknown) => send(response, { status: 400, body: { error: String(error) } }),
      );
      return;
    }
    send(response, { status: 404, body: { error: 'No such fake vendor' } });
  });
  return new Promise((resolve) =>
    server.listen(port, '127.0.0.1', () =>
      resolve({ close: () => new Promise((closed) => server.close(() => closed())) }),
    ),
  );
};

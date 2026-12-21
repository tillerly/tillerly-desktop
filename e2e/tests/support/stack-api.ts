import { expect, type APIResponse, type Page } from '@playwright/test';
import { ROUTES_OF_THE_PERSON } from '@tillerly/contracts/tenants/tenants.constants';
import { DASHBOARD_URL, DEVELOPER, VENDORS_URL } from '../../stack/stack.constants';
import {
  BITBUCKET_PATH,
  BUILDKITE_PATH,
  CONTROL_PATH,
  GITHUB_PATH,
  GITLAB_PATH,
  JIRA_PATH,
} from '../../vendors/vendors.constants';
import type {
  FakeBuild,
  FakeComment,
  FakeOpenRead,
  FakePipeline,
  FakePullRequest,
  FakeWorkflowRun,
} from '../../vendors/vendors.interface';
import { doorOf, misreadOf } from './answers';
import type { ConnectorRow, MeRow, ProjectRow, Refusal, WorkTenantRow } from './support.interface';
import type { CodeHostKey, TenantKind } from './support.types';

// The stack's API as the specs reach it: the member signed in through the page, a link the API
// wrote read as a path of the dashboard, StackApi for what a test sets up rather than tests — under
// the member's organization —, and the fake vendors.
//
// The token the fake Bitbucket accepts: no secret, as nothing of the stack is.
export const WORKING_TOKEN = 'an-e2e-token';

// Signs the member in through the page, as a person does: what every test starts from.
export const signIn = async (page: Page): Promise<void> => {
  await page.goto('/');
  await page.getByRole('textbox', { name: 'Email' }).fill(DEVELOPER.email);
  await page.getByRole('textbox', { name: 'Password' }).fill(DEVELOPER.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL('**/work');
};

// A link the API wrote, as a path of the dashboard: its path and token, since the link names the host
// the API was told.
export const dashboardPathOf = (link: string): string => {
  const { pathname, hash } = new URL(link);
  return `${pathname}${hash}`;
};

type WriteMethod = 'POST' | 'PUT' | 'PATCH' | 'DELETE';

// Whether a path, as a test writes it, is already the API's own: a route of the person, outside a
// tenant (ROUTES_OF_THE_PERSON), or a route a test names under a tenant itself.
const isApiPathAsWritten = (path: string): boolean =>
  path.startsWith('/tenants/') ||
  ROUTES_OF_THE_PERSON.some(
    (route) => path === route || path.startsWith(`${route}/`) || path.startsWith(`${route}?`),
  );

// The API as the signed-in dashboard calls it, for what a test sets up rather than tests: a write
// carries the dashboard's Origin, or the API refuses it. A route of the work is written as the
// dashboard writes it, under the tenant (D174) — the member's organization, the tenant every test of
// the work acts in, or their own tenant when the test asks it —, unless the test names a tenant itself.
export class StackApi {
  private organization: Promise<WorkTenantRow> | undefined;
  private work: Promise<string> | undefined;

  constructor(
    private readonly page: Page,
    private readonly workIn: TenantKind = 'organization',
  ) {}

  async get<T>(path: string): Promise<T> {
    const url = await this.urlOf(path);
    const response = await this.page.request.get(url);
    expect(response.ok(), `GET ${path}`).toBe(true);
    return this.read<T>('GET', url, response);
  }

  // The URL a path of a test is asked at: the API's own as written, a route of the work under the
  // member's organization.
  private async urlOf(path: string): Promise<string> {
    if (isApiPathAsWritten(path)) return `/api${path}`;
    return `/api/tenants/${await this.workTenantId()}${path}`;
  }

  // The tenant the routes of the work are asked in: the organization's, or the person's own.
  workTenantId(): Promise<string> {
    this.work ??= this.get<MeRow>('/me').then(
      ({ tenants }) => tenants.find((tenant) => tenant.kind === this.workIn)?.id ?? '',
    );
    return this.work;
  }

  // An answer the test reads, parsed first as the dashboard reads it (answers.ts, D177): what the
  // test sets up from is what the dashboard would read.
  private async read<T>(method: string, url: string, response: APIResponse): Promise<T> {
    const body: unknown = await response.json();
    const door = doorOf(method, new URL(url, DASHBOARD_URL).pathname);
    const misread =
      door === null ? [] : await misreadOf(door, { status: response.status(), json: true, body });
    expect(misread, `${method} ${url}: what the dashboard reads`).toEqual([]);
    return body as T;
  }

  // The tenant of the organization the signed-in person is a member of: the member's Acme.
  async organizationTenantId(): Promise<string> {
    return (await this.organizationTenant()).id;
  }

  // The same, as a person's Runner names it (D175): its id and its name, read once.
  organizationTenant(): Promise<WorkTenantRow> {
    this.organization ??= this.get<MeRow>('/me').then(({ tenants }) => {
      const organization = tenants.find((tenant) => tenant.kind === 'organization');
      return { id: organization?.id ?? '', name: organization?.name ?? '' };
    });
    return this.organization;
  }

  async write(method: WriteMethod, path: string, data?: object): Promise<void> {
    const response = await this.page.request.fetch(await this.urlOf(path), {
      method,
      data,
      headers: { Origin: DASHBOARD_URL },
    });
    expect(response.ok(), `${method} ${path}: ${await response.text()}`).toBe(true);
  }

  // A read whose refusal the test reads: its status and the code it was answered (D174).
  async refusal(path: string): Promise<Refusal> {
    const response = await this.page.request.get(await this.urlOf(path));
    const body = (await response.json()) as { code: string };
    return { status: response.status(), code: body.code };
  }

  // A write whose refusal the test reads: its answer, whatever its status.
  async attempt(method: WriteMethod, path: string, data?: object): Promise<APIResponse> {
    return this.page.request.fetch(await this.urlOf(path), {
      method,
      data,
      headers: { Origin: DASHBOARD_URL },
    });
  }

  // A write whose answer the test reads: what the API created.
  async create<T>(path: string, data: object): Promise<T> {
    const url = await this.urlOf(path);
    const response = await this.page.request.post(url, {
      data,
      headers: { Origin: DASHBOARD_URL },
    });
    expect(response.ok(), `POST ${path}: ${await response.text()}`).toBe(true);
    return this.read<T>('POST', url, response);
  }

  async connector(key: string): Promise<ConnectorRow> {
    const found = (await this.get<ConnectorRow[]>('/connectors')).find((each) => each.key === key);
    expect(found, `the connector ${key}`).toBeDefined();
    return found as ConnectorRow;
  }

  // The bitbucket connector pointed at the fake Bitbucket: its card has no URL to edit.
  async pointBitbucketAtFake(): Promise<ConnectorRow> {
    const bitbucket = await this.connector('bitbucket');
    await this.write('PATCH', `/connectors/${bitbucket.id}`, {
      url: `${VENDORS_URL}${BITBUCKET_PATH}`,
    });
    return bitbucket;
  }

  // The bitbucket connector on the fake, with a credential it accepts.
  async connectBitbucket(): Promise<void> {
    const bitbucket = await this.pointBitbucketAtFake();
    await this.write('PUT', `/connectors/${bitbucket.id}/credential`, {
      label: 'Bitbucket token',
      username: 'developer@acme.test',
      token: WORKING_TOKEN,
    });
  }

  // The bitbucket connector on the fake, with no credential: its card shows the form.
  async withoutBitbucketCredential(): Promise<void> {
    await this.withoutCredentialOn(await this.pointBitbucketAtFake());
  }

  // The github connector with no token: a read of GitHub is refused before it is sent (D196).
  async withoutGitHubCredential(): Promise<void> {
    await this.withoutCredentialOn(await this.connector('github'));
  }

  // The jira connector with no credential: no ticket of its site is read.
  async withoutJiraCredential(): Promise<void> {
    await this.withoutCredentialOn(await this.connector('jira'));
  }

  // The gitlab connector with no token.
  async withoutGitLabCredential(): Promise<void> {
    await this.withoutCredentialOn(await this.connector('gitlab'));
  }

  // The connector's credential removed, when it has one.
  private async withoutCredentialOn(connector: ConnectorRow): Promise<void> {
    if (connector.credential !== null) {
      await this.write('DELETE', `/connectors/${connector.id}/credential`);
    }
  }

  // A project's tickets on the built-in Jira site, its Site URL on the fakes so that nothing of the
  // stack reaches a real one: what a resolver's session needs before it is prepared. Its filter is
  // the tracker project's key, narrowed to the label when one is given.
  async ticketsOnJira(
    projectId: string,
    projectKey: string,
    label: string | null = null,
  ): Promise<void> {
    const jira = await this.connector('jira');
    await this.write('PATCH', `/connectors/${jira.id}`, { url: `${VENDORS_URL}${JIRA_PATH}` });
    await this.write('PATCH', `/projects/${projectId}`, {
      connectors: { tickets: { connectorId: jira.id, projectKey, label } },
    });
  }

  // The jira connector on the fake, with a credential it accepts: the Builder reads its tickets.
  async connectJira(): Promise<void> {
    const jira = await this.connector('jira');
    await this.write('PATCH', `/connectors/${jira.id}`, { url: `${VENDORS_URL}${JIRA_PATH}` });
    await this.write('PUT', `/connectors/${jira.id}/credential`, {
      label: 'Jira token',
      username: 'developer@acme.test',
      token: WORKING_TOKEN,
    });
  }

  // The github connector on the fake GitHub, with a token it accepts.
  async connectGitHub(): Promise<void> {
    const github = await this.connector('github');
    await this.write('PATCH', `/connectors/${github.id}`, { url: `${VENDORS_URL}${GITHUB_PATH}` });
    await this.write('PUT', `/connectors/${github.id}/credential`, {
      label: 'GitHub token',
      token: WORKING_TOKEN,
    });
  }

  // The gitlab connector on the fake GitLab, with a token it accepts.
  async connectGitLab(): Promise<void> {
    const gitlab = await this.connector('gitlab');
    await this.write('PATCH', `/connectors/${gitlab.id}`, { url: `${VENDORS_URL}${GITLAB_PATH}` });
    await this.write('PUT', `/connectors/${gitlab.id}/credential`, {
      label: 'GitLab token',
      token: WORKING_TOKEN,
    });
  }

  // The buildkite connector on the fake Buildkite's organization, with a token it accepts: the build
  // sync reads the member's builds there.
  async connectBuildkite(): Promise<void> {
    const buildkite = await this.connector('buildkite');
    await this.write('PATCH', `/connectors/${buildkite.id}`, {
      url: `${VENDORS_URL}${BUILDKITE_PATH}`,
    });
    await this.write('PUT', `/connectors/${buildkite.id}/credential`, {
      label: 'Buildkite token',
      token: WORKING_TOKEN,
    });
  }

  // The project's Tickets on GitHub Issues: the github connector, its Issues repository and a
  // label. The connector is connected by connectGitHub.
  async ticketsOnGitHub(projectId: string, repository: string, label: string | null = null) {
    const github = await this.connector('github');
    await this.write('PATCH', `/projects/${projectId}`, {
      connectors: { tickets: { connectorId: github.id, projectKey: repository, label } },
    });
  }

  // A project's Tickets on GitLab's issues: the gitlab connector, the project's path to read its
  // issues in — none, its own —, and the label that narrows them.
  async ticketsOnGitLab(projectId: string, path: string | null, label: string | null = null) {
    const gitlab = await this.connector('gitlab');
    await this.write('PATCH', `/projects/${projectId}`, {
      connectors: { tickets: { connectorId: gitlab.id, projectKey: path, label } },
    });
  }

  // The member's projects from their code host, these repositories of it imported.
  async importRepositories(
    slugs: readonly string[],
    codeHost: CodeHostKey = 'bitbucket',
  ): Promise<ProjectRow[]> {
    await this.write('PUT', '/projects/source', { source: 'code_host' });
    const known = await this.get<ProjectRow[]>('/projects');
    const missing = slugs.filter((slug) => !known.some((project) => project.codeHostRepo === slug));
    if (missing.length > 0) {
      await this.write('POST', '/projects/import', { codeHost, repositories: missing });
    }
    const projects = await this.get<ProjectRow[]>('/projects');
    return slugs.map((slug) => {
      const project = projects.find((each) => each.codeHostRepo === slug);
      expect(project, `the project of ${slug}`).toBeDefined();
      return project as ProjectRow;
    });
  }
}

const control = async (path: string, body: object): Promise<void> => {
  const response = await fetch(`${VENDORS_URL}${CONTROL_PATH}/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  expect(response.ok, `the fake vendors' ${path}`).toBe(true);
};

// The fake vendors, set as a test needs them.
export const fakeVendors = {
  putPullRequest: (
    pullRequest: FakePullRequest,
    codeHost: CodeHostKey = 'bitbucket',
  ): Promise<void> => control(`${codeHost}/pull-requests`, pullRequest),
  addComment: (comment: FakeComment, codeHost: CodeHostKey = 'bitbucket'): Promise<void> =>
    control(`${codeHost}/comments`, comment),
  // A workflow run of GitHub Actions.
  putRun: (run: FakeWorkflowRun): Promise<void> => control('github/runs', run),
  // A pipeline of GitLab CI.
  putPipeline: (pipeline: FakePipeline): Promise<void> => control('gitlab/pipelines', pipeline),
  // A build of Buildkite, on a pipeline of the fake organization.
  putBuild: (build: FakeBuild): Promise<void> => control('buildkite/builds', build),
  // A token every fake vendor refuses from now on, as one revoked on the vendor's side: a stored
  // credential refused, since a refused token is never stored (D223). It lasts as long as the stack:
  // a test revokes a token of its own, never WORKING_TOKEN, which every other test stores.
  revoke: (token: string): Promise<void> => control('revoked', { token }),
  // The reads of the open pull requests the fake code hosts answered, in their order (D192).
  openReads: async (): Promise<FakeOpenRead[]> => {
    const response = await fetch(`${VENDORS_URL}${CONTROL_PATH}/open-reads`);
    expect(response.ok, "the fake vendors' open reads").toBe(true);
    return (await response.json()) as FakeOpenRead[];
  },
};

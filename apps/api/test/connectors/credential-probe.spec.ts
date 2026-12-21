import { TriedCredentials } from '../../src/connectors/vendors/tried-credentials.service';
import { CATALOGUE } from './catalogue-fixtures';
import { HarnessDescriptors } from '../../src/harnesses/descriptors/harness-descriptors';
import { describe, expect, test } from 'vitest';
import type { HarnessReadiness } from '../../src/harnesses/harnesses.interface';
import { ClaudeHarnessDescriptor } from '../../src/harnesses/claude/claude-harness.descriptor';
import { ClaudeServerNameUtils } from '../../src/harnesses/claude/utils/claude-server-name.utils';
import { ConnectorNamesUtils } from '../../src/connectors/utils/connector-names.utils';
import type { OwnerRef } from '../../src/tenancy/tenancy.interface';
import type { HarnessServer } from '@tillerly/runner/protocol/harnesses/harnesses.types';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { BitbucketError } from '../../src/providers/atlassian/code-host/bitbucket.errors';
import type { CiProvider } from '../../src/connectors/ci/ci-provider.port';
import type { CodeHost } from '../../src/connectors/code-hosts/code-host.port';
import { REFUSED_STATUSES } from '../../src/connectors/connectors.constants';
import { CiError } from '../../src/connectors/ci/ci.errors';
import { JIRA_REFUSED_STATUSES } from '../../src/providers/atlassian/tracker/jira.constants';
import type { ConnectorRepository } from '../../src/connectors/connector.repository';
import type { ConnectorForUse } from '../../src/connectors/connectors.interface';
import type {
  McpProbeInput,
  McpProbeResult,
  ProbeOutcome,
} from '../../src/connectors/probes/probes.interface';
import { AgentMcpCheckUtils } from '../../src/connectors/probes/utils/agent-mcp-check.utils';
import type {
  CredentialValidation,
  StoredCredential,
} from '../../src/credentials/credentials.interface';
import type { CredentialsService } from '../../src/credentials/credentials.service';
import { JiraError } from '../../src/providers/atlassian/tracker/jira.errors';
import type { McpProbeClient } from '../../src/connectors/probes/mcp-probe.client';
import type { AuthHeadersUtils } from '../../src/connectors/utils/auth-headers.utils';
import type { CredentialProblemUtils } from '../../src/credentials/utils/credential-problem.utils';
import type { TicketTrackersService } from '../../src/connectors/trackers/ticket-trackers.service';
import type { HarnessesService } from '../../src/harnesses/harnesses.service';
import { OWNER } from '../tenancy/owner-fixtures';
import { VendorHttpUtils } from '../../src/connectors/vendors/vendor-http.utils';
import { ConnectorProbesService } from '../../src/connectors/probes/connector-probes.service';
import { McpVerdictsUtils } from '../../src/connectors/probes/utils/mcp-verdicts.utils';
import { RunConnectorsService } from '../../src/connectors/run-connectors.service';
import { ConnectorCatalogueUtils } from '../../src/connectors/utils/connector-catalogue.utils';
import { RunConnectorPartsUtils } from '../../src/connectors/utils/run-connector-parts.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { ApiVerdictsUtils } from '../../src/connectors/probes/utils/api-verdicts.utils';
import type { ConnectorKind } from '../../src/connectors/connectors.types';

// Proves what a connection test records on a stored credential, `ConnectorProbesService` built
// with `new` over stand-ins of its edges: an unreachable service, a 5xx or a Jira 403 record
// nothing, a 401 records it refused and a success ok, each for the secret tested; GitHub's card
// checked by its code host, tracker and CI; GitLab's agents' MCP server (D166); an MCP server
// with fewer tools than the catalogue's minimum; and a server authorized in the harness, read
// from the Runner's report, no CLI run.
//
// Seen failing with every failure recorded, and with the test's rule of the agents' MCP server
// turned off (`TESTED_AGENT_MCP`).
const credential = { id: 'cred-1', encryptedSecret: 'v1:tested' } as StoredCredential;

// A built-in connector with a stored credential, of its kind. The built-in Jira and GitHub connectors
// are the default sites of their trackers: they are tested as trackers too.
const connectorOf = (
  key: string,
  kind: ConnectorKind = 'api',
  url: string | null = null,
): ConnectorForUse => ({
  tenantId: OWNER.tenantId,
  memberId: OWNER.memberId,
  id: 'conn-1',
  key,
  name: key,
  kind,
  authMode: 'credential',
  authScheme: 'basic',
  url,
  harnessServerName: null,
  tracker: TRACKER_SITES.includes(key) ? key : null,
  builtIn: true,
  credential,
});
const TRACKER_SITES = ['jira', 'github'];

const connector = (key: string): ConnectorForUse => connectorOf(key);

// An MCP server of the catalogue, with a stored credential.
const mcpConnector = (key: string): ConnectorForUse =>
  connectorOf(key, 'mcp', 'https://mcp.example.com/mcp');

// What an MCP server answered a probe with: it took the credential, with these tools.
const answeredWith = (toolNames: string[]): McpProbeResult => ({
  ok: true,
  rejected: false,
  toolNames,
  message: `Connected: ${toolNames.length} tools`,
  status: null,
  cause: null,
});

// What an MCP server failed a probe with: refused (401 or 403) or not, its status and its words.
const failedWith = (rejected: boolean, status: number | null, cause: string): McpProbeResult => ({
  ok: false,
  rejected,
  toolNames: [],
  message: `The server refused the credential (${status})`,
  status,
  cause,
});

// The checks each adapter of an account brings for its connector's key: GitHub's card is checked by
// its tracker's, its code host's and its CI provider's.
interface AccountCalls {
  tracker: () => Promise<string>;
  codeHost: () => Promise<string>;
  ci: () => Promise<string>;
}

// The registries, as the plug-ins fill them: each adapter brings its check and what refuses it.
// Bitbucket, Buildkite and a GitLab CI with the one call; GitHub with one call per port.
const registriesOf = (call: () => Promise<string>, account: AccountCalls) => ({
  codeHosts: [
    { connectorKey: 'bitbucket', checkAccess: call, refusedStatuses: REFUSED_STATUSES },
    { connectorKey: 'github', checkAccess: account.codeHost, refusedStatuses: [401] },
  ] as unknown as CodeHost[],
  ciProviders: [
    { connectorKey: 'buildkite', checkAccess: call, refusedStatuses: REFUSED_STATUSES },
    { connectorKey: 'gitlab-ci', checkAccess: call, refusedStatuses: REFUSED_STATUSES },
    { connectorKey: 'github', checkAccess: account.ci, refusedStatuses: [401] },
  ] as unknown as CiProvider[],
  trackers: {
    of: (kind: string) =>
      ({
        jira: { checkAccess: call, refusedStatuses: JIRA_REFUSED_STATUSES },
        github: { checkAccess: account.tracker, refusedStatuses: [401] },
      })[kind] ?? null,
  } as unknown as TicketTrackersService,
});

const NOT_CALLED: AccountCalls = {
  tracker: () => Promise.reject(new Error('not called')),
  codeHost: () => Promise.reject(new Error('not called')),
  ci: () => Promise.reject(new Error('not called')),
};

// A test of a connector, over stand-ins of the edges: the client answers `call` (GitHub's adapters
// `account`), the MCP server `probe`, and the outcomes recorded on the credential are returned with
// the connector's. What is recorded is the service's own rule.
const testedOf = async (
  key: string | ConnectorForUse,
  call: () => Promise<string>,
  probe: McpProbeResult = answeredWith([]),
  account: AccountCalls = NOT_CALLED,
  asked: McpProbeInput[] = [],
): Promise<{ recorded: CredentialValidation[]; outcome: ProbeOutcome | null }> => {
  const recorded: CredentialValidation[] = [];
  const outcomes: ProbeOutcome[] = [];
  const tested = typeof key === 'string' ? connector(key) : key;
  const registries = registriesOf(call, account);
  const service = new ConnectorProbesService(
    {
      findForUseById: () => Promise.resolve(tested),
      recordStatus: (_owner: OwnerRef, _id: string, outcome: ProbeOutcome) => {
        outcomes.push(outcome);
        return Promise.resolve();
      },
      enabledCodeHostRepo: () => Promise.resolve('acme/shop'),
    } as unknown as ConnectorRepository,
    {
      recordValidation: (validation: CredentialValidation) => {
        recorded.push(validation);
        return Promise.resolve();
      },
      secretOf: () => 'secret',
    } as unknown as CredentialsService,
    {} as HarnessesService,
    registries.codeHosts,
    registries.ciProviders,
    {
      probe: (input: McpProbeInput) => {
        asked.push(input);
        return Promise.resolve(probe);
      },
    } as unknown as McpProbeClient,
    new ConnectorCatalogueUtils(CATALOGUE),
    { build: () => ({ Authorization: 'Bearer secret' }) } as unknown as AuthHeadersUtils,
    {} as ConnectorNamesUtils,
    { problemOf: () => null } as unknown as CredentialProblemUtils,
    registries.trackers,
    new McpVerdictsUtils(),
    new ErrorUtils(),
    new VendorHttpUtils(new ErrorUtils(), new OptionalUtils()),
    new ApiVerdictsUtils(),
    new OptionalUtils(),
    new RunConnectorPartsUtils(new OptionalUtils()),
    new AgentMcpCheckUtils(),
    new TriedCredentials(),
  );
  await service.check(OWNER, 'conn-1');
  return { recorded, outcome: outcomes[0] ?? null };
};

const testedWith = async (
  key: string | ConnectorForUse,
  call: () => Promise<string>,
  probe?: McpProbeResult,
): Promise<CredentialValidation[]> => (await testedOf(key, call, probe)).recorded;

describe('ConnectorProbesService.check: what a test records on a stored credential', () => {
  test('Given Bitbucket not reachable, when a credential is tested, then nothing is recorded: a refused one stays refused', async () => {
    const recorded = await testedWith('bitbucket', () =>
      Promise.reject(new BitbucketError('Bitbucket API not reachable: fetch failed')),
    );

    expect(recorded).toEqual([]);
  });

  test('Given Bitbucket answering 5xx, when a credential is tested, then nothing is recorded', async () => {
    const recorded = await testedWith('bitbucket', () =>
      Promise.reject(new BitbucketError('Bitbucket answered 503', 503)),
    );

    expect(recorded).toEqual([]);
  });

  test('Given a Jira 403, which is not a refusal of the credential, when it is tested, then nothing is recorded', async () => {
    const recorded = await testedWith('jira', () =>
      Promise.reject(new JiraError('Jira answered 403', 403)),
    );

    expect(recorded).toEqual([]);
  });

  test('Given Bitbucket refusing the credential (401), when it is tested, then it is recorded refused, for the secret tested', async () => {
    const recorded = await testedWith('bitbucket', () =>
      Promise.reject(new BitbucketError('Bitbucket refused the credential (401)', 401)),
    );

    expect(recorded).toEqual([
      { credential, status: 'error', message: 'Bitbucket refused the credential (401)' },
    ]);
  });

  test('Given a CI provider the registry holds, when its connector is tested, then its own adapter checks it, and its refusal is recorded', async () => {
    const recorded = await testedWith('gitlab-ci', () =>
      Promise.reject(new CiError('GitLab refused the token (403)', 403)),
    );

    expect(recorded).toEqual([
      { credential, status: 'error', message: 'GitLab refused the token (403)' },
    ]);
  });

  test('Given an API connector no adapter checks, when it is tested, then it cannot be tested, and nothing is recorded', async () => {
    const recorded = await testedWith('statuspage', () => Promise.resolve('not called'));

    expect(recorded).toEqual([]);
  });

  test('Given a service that accepts the credential, when it is tested, then it is recorded ok, for the secret tested', async () => {
    const recorded = await testedWith('jira', () => Promise.resolve('Can read Jira as Dev'));

    expect(recorded).toEqual([{ credential, status: 'ok', message: 'Can read Jira as Dev' }]);
  });

  test('Given GitHub’s card, whose token the code host, the tracker and the CI read with, when it is tested and every check passes, then it is ok, every check said, and the credential recorded ok', async () => {
    const { recorded, outcome } = await testedOf(
      'github',
      () => Promise.reject(new Error('not called')),
      undefined,
      {
        tracker: () => Promise.resolve('Can read GitHub’s issues as octocat'),
        codeHost: () => Promise.resolve('Can read the pull requests of acme/shop'),
        ci: () => Promise.resolve('Can read the workflow runs of acme/shop'),
      },
    );

    const message =
      'Can read GitHub’s issues as octocat; Can read the pull requests of acme/shop; Can read the workflow runs of acme/shop';
    expect(outcome).toEqual({ status: 'ok', message });
    expect(recorded).toEqual([{ credential, status: 'ok', message }]);
  });

  test('Given GitHub’s card whose token lacks Actions, when it is tested, then it fails saying which check failed and why, and nothing is recorded on the credential: a 403 does not refuse the token', async () => {
    const { recorded, outcome } = await testedOf(
      'github',
      () => Promise.reject(new Error('not called')),
      undefined,
      {
        tracker: () => Promise.resolve('Can read GitHub’s issues as octocat'),
        codeHost: () => Promise.resolve('Can read the pull requests of acme/shop'),
        ci: () =>
          Promise.reject(
            new CiError(
              'GitHub refused the request (403): Resource not accessible by personal access token: reading workflow runs needs the token’s Actions read-only permission',
              403,
            ),
          ),
      },
    );

    expect(outcome?.status).toBe('error');
    expect(outcome?.message).toContain('Can read the pull requests of acme/shop');
    expect(outcome?.message).toContain('needs the token’s Actions read-only permission');
    expect(recorded).toEqual([]);
  });

  test('Given GitHub’s card whose token one check refuses (401), when it is tested, then the credential is recorded refused', async () => {
    const { recorded } = await testedOf(
      'github',
      () => Promise.reject(new Error('not called')),
      undefined,
      {
        tracker: () => Promise.reject(new CiError('GitHub refused the token (401)', 401)),
        codeHost: () => Promise.resolve('Can read the pull requests of acme/shop'),
        ci: () => Promise.resolve('Can read the workflow runs of acme/shop'),
      },
    );

    expect(recorded).toEqual([
      {
        credential,
        status: 'error',
        message:
          'GitHub refused the token (401); Can read the pull requests of acme/shop; Can read the workflow runs of acme/shop',
      },
    ]);
  });

  test('Given GitLab’s card on its REST API’s URL, when it is tested, then the agents’ MCP server under that URL is asked for its tools with its toolsets and the token, and the credential recorded ok (D166)', async () => {
    const asked: McpProbeInput[] = [];
    const { recorded, outcome } = await testedOf(
      connectorOf('gitlab', 'api', 'https://gitlab.com/api/v4/'),
      () => Promise.reject(new Error('not called')),
      answeredWith(['get_work_item', 'save_work_item', 'get_job']),
      NOT_CALLED,
      asked,
    );

    expect(asked).toEqual([
      {
        url: 'https://gitlab.com/api/v4/mcp',
        headers: {
          'X-Gitlab-Enabled-Mcp-Server-Toolsets': 'core,work_items,ci',
          Authorization: 'Bearer secret',
        },
      },
    ]);
    const message = "The agents can use gitlab's MCP server: 3 tools";
    expect(outcome).toEqual({ status: 'ok', message });
    expect(recorded).toEqual([{ credential, status: 'ok', message }]);
  });

  test('Given GitLab’s MCP server refusing the token with a 403 — a legacy token —, when the card is tested, then the credential is recorded refused, in GitLab’s words (D166)', async () => {
    const { recorded } = await testedOf(
      connectorOf('gitlab', 'api', 'https://gitlab.com/api/v4'),
      () => Promise.reject(new Error('not called')),
      failedWith(true, 403, 'Streamable HTTP error: Error POSTing to endpoint: insufficient_scope'),
    );

    expect(recorded).toEqual([
      {
        credential,
        status: 'error',
        message:
          "gitlab's MCP server, which the agents use, refused the token (403): Streamable HTTP error: Error POSTing to endpoint: insufficient_scope",
      },
    ]);
  });

  test('Given GitLab’s MCP server not answering, when the card is tested, then it fails saying so, and nothing is recorded on the credential (D166)', async () => {
    const { recorded, outcome } = await testedOf(
      connectorOf('gitlab', 'api', 'https://gitlab.com/api/v4'),
      () => Promise.reject(new Error('not called')),
      failedWith(false, null, 'no answer within 20 seconds'),
    );

    expect(outcome).toEqual({
      status: 'error',
      message:
        "gitlab's MCP server, which the agents use, did not answer: no answer within 20 seconds",
    });
    expect(recorded).toEqual([]);
  });

  test('Given a long failure of GitLab’s MCP server, when the card is tested, then its words are cut, not a page of them (D166)', async () => {
    const { outcome } = await testedOf(
      connectorOf('gitlab', 'api', 'https://gitlab.com/api/v4'),
      () => Promise.reject(new Error('not called')),
      failedWith(true, 403, 'x'.repeat(1000)),
    );

    expect(outcome?.message).toBe(
      `gitlab's MCP server, which the agents use, refused the token (403): ${'x'.repeat(300)}`,
    );
  });

  test('Given GitLab’s card with no URL, when it is tested, then no MCP server is asked: it is under the URL the card lacks (D166)', async () => {
    const asked: McpProbeInput[] = [];
    const { outcome } = await testedOf(
      connectorOf('gitlab'),
      () => Promise.reject(new Error('not called')),
      answeredWith([]),
      NOT_CALLED,
      asked,
    );

    expect(asked).toEqual([]);
    expect(outcome).toEqual({ status: 'error', message: 'gitlab cannot be tested' });
  });

  test('Given GitHub’s card, whose agents’ MCP server has an address of its own, when it is tested, then that server is not asked (D166)', async () => {
    const asked: McpProbeInput[] = [];
    await testedOf(
      'github',
      () => Promise.reject(new Error('not called')),
      answeredWith([]),
      {
        tracker: () => Promise.resolve('Can read GitHub’s issues as octocat'),
        codeHost: () => Promise.resolve('Can read the pull requests of acme/shop'),
        ci: () => Promise.resolve('Can read the workflow runs of acme/shop'),
      },
      asked,
    );

    expect(asked).toEqual([]);
  });

  test('Given the Atlassian MCP server answering with fewer tools than the catalogue expects, when its credential is tested, then it is recorded refused, naming the missing scopes', async () => {
    const recorded = await testedWith(
      mcpConnector('atlassian'),
      () => Promise.reject(new Error('not called')),
      answeredWith(['search', 'fetch']),
    );

    expect(recorded).toEqual([
      {
        credential,
        status: 'error',
        message:
          'Connected, but with only 2 tools: the API token misses the granular Jira scopes (read:jira-work and the write scopes), so the Jira tools are hidden',
      },
    ]);
  });

  test('Given an MCP server the catalogue expects no number of tools of, when its credential is tested with few tools, then it is recorded ok', async () => {
    const recorded = await testedWith(
      mcpConnector('slack'),
      () => Promise.reject(new Error('not called')),
      answeredWith(['post']),
    );

    expect(recorded).toEqual([{ credential, status: 'ok', message: 'Connected: 1 tools' }]);
  });
});

// Claude Code's own reading of a report: the servers matched as it names their tools.
const claude = new ClaudeHarnessDescriptor(new ClaudeServerNameUtils());

// Datadog, authorized in Claude Code under a second account of the connector.
const datadog: ConnectorForUse = {
  tenantId: OWNER.tenantId,
  memberId: OWNER.memberId,
  id: 'conn-1',
  key: 'datadog',
  name: 'datadog',
  kind: 'mcp',
  authMode: 'harness',
  authScheme: 'basic',
  url: 'https://mcp.example.com/mcp',
  harnessServerName: 'claude.ai Datadog (2)',
  tracker: null,
  builtIn: true,
  credential: null,
};

// What a test sets of the owner's harness's readiness: ready, with no server reported, by default.
interface ReadinessGiven {
  ok?: boolean;
  status?: HarnessReadiness['status'];
  message?: string;
  servers?: HarnessServer[];
}

// The run's connectors and the tests over the one connector given, with the readiness of the owner's
// harness given, and what a test of it records.
const harnessConnectors = (readiness: ReadinessGiven = {}) => {
  const statuses: ProbeOutcome[] = [];
  const repository = {
    findManyForUse: () => Promise.resolve([datadog]),
    findForUseById: () => Promise.resolve(datadog),
    recordStatus: (_owner: OwnerRef, _id: string, outcome: ProbeOutcome) => {
      statuses.push(outcome);
      return Promise.resolve();
    },
  } as unknown as ConnectorRepository;
  const names = new ConnectorNamesUtils(
    new HarnessDescriptors([new ClaudeHarnessDescriptor(new ClaudeServerNameUtils())]),
  );
  const probes = new ConnectorProbesService(
    repository,
    {} as CredentialsService,
    {
      readiness: (): Promise<Partial<HarnessReadiness>> =>
        Promise.resolve({
          ok: readiness.ok ?? true,
          status: readiness.status ?? 'ok',
          message: readiness.message ?? '',
          descriptor: claude,
          binaryPath: '/opt/claude',
          servers: readiness.servers ?? [],
        }),
    } as unknown as HarnessesService,
    [],
    [],
    {} as McpProbeClient,
    new ConnectorCatalogueUtils(CATALOGUE),
    {} as AuthHeadersUtils,
    names,
    {} as CredentialProblemUtils,
    {} as TicketTrackersService,
    new McpVerdictsUtils(),
    new ErrorUtils(),
    new VendorHttpUtils(new ErrorUtils(), new OptionalUtils()),
    new ApiVerdictsUtils(),
    new OptionalUtils(),
    new RunConnectorPartsUtils(new OptionalUtils()),
    new AgentMcpCheckUtils(),
    new TriedCredentials(),
  );
  const run = new RunConnectorsService(
    repository,
    {} as CredentialsService,
    {} as AuthHeadersUtils,
    names,
    {} as CredentialProblemUtils,
    new RunConnectorPartsUtils(new OptionalUtils()),
    new ConnectorCatalogueUtils(CATALOGUE),
  );
  return { probes, run, statuses };
};

const LISTED: HarnessServer[] = [
  { name: 'claude.ai Datadog', status: 'connected' },
  { name: 'claude.ai Datadog (2)', status: 'needs_login' },
];

describe("The connectors of a run and their test: a server authorized in the harness, from the Runner's report", () => {
  test('Given the servers a Runner reported, when a run resolves the connector, then it reads the report it is given, matched as Claude Code names the tools, and no CLI is run', async () => {
    const { run } = harnessConnectors();
    const resolve = (servers: HarnessServer[]) =>
      run.resolveForRun({
        owner: OWNER,
        keys: ['datadog'],
        agentKeys: ['datadog'],
        descriptor: claude,
        servers,
        binaryPath: '/opt/claude',
      });

    const needsLogin = await resolve(LISTED);
    const connected = await resolve([{ name: 'claude.ai Datadog (2)', status: 'connected' }]);

    expect(needsLogin.blockers).toEqual([
      'claude.ai Datadog (2) needs a login: run /opt/claude, use /mcp and log in to claude.ai Datadog (2)',
    ]);
    expect(connected).toMatchObject({
      blockers: [],
      harnessNames: { datadog: 'claude.ai Datadog (2)' },
    });
  });

  test("Given Test connection, when the owner's harness is ready, then the server's status in their Runner's report is recorded; when it is not, why it is not", async () => {
    const ready = harnessConnectors({ servers: LISTED });
    const notChecked = harnessConnectors({
      ok: false,
      status: 'unknown',
      message: 'Not checked yet: your machine checks it when it connects',
    });
    const notReady = harnessConnectors({
      ok: false,
      status: 'error',
      message: 'No API key: add one, or switch to the account login',
    });

    await ready.probes.check(OWNER, 'conn-1');
    await notChecked.probes.check(OWNER, 'conn-1');
    await notReady.probes.check(OWNER, 'conn-1');

    expect(ready.statuses).toEqual([
      {
        status: 'error',
        message:
          'claude.ai Datadog (2) needs a login: run /opt/claude, use /mcp and log in to claude.ai Datadog (2)',
      },
    ]);
    // Not checked yet is no error: unknown, as the readiness says it (D139).
    expect(notChecked.statuses).toEqual([
      { status: 'unknown', message: 'Not checked yet: your machine checks it when it connects' },
    ]);
    expect(notReady.statuses).toEqual([
      { status: 'error', message: 'No API key: add one, or switch to the account login' },
    ]);
  });
});

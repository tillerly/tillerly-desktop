import { Inject, Injectable } from '@nestjs/common';
import { assertFound } from '../../common/assert';
import { ErrorUtils } from '../../common/utils/error.utils';
import { HarnessesService } from '../../harnesses/harnesses.service';
import { CredentialsService } from '../../credentials/credentials.service';
import type { StoredCredential } from '../../credentials/credentials.interface';
import { CredentialProblemUtils } from '../../credentials/utils/credential-problem.utils';
import type { OwnerRef } from '../../tenancy/tenancy.interface';
import { CiProvider } from '../ci/ci-provider.port';
import { CI_PROVIDERS } from '../ci/ci.constants';
import { CodeHost } from '../code-hosts/code-host.port';
import { CODE_HOSTS } from '../code-hosts/code-hosts.constants';
import { ConnectorRepository } from '../connector.repository';
import { ConnectorNotFound, VendorError } from '../connectors.errors';
import type { ConnectorForUse } from '../connectors.interface';
import type { ConnectorAuthMode, ConnectorKind } from '../connectors.types';
import { TicketTrackersService } from '../trackers/ticket-trackers.service';
import { AuthHeadersUtils } from '../utils/auth-headers.utils';
import { ConnectorCatalogueUtils } from '../utils/connector-catalogue.utils';
import { ConnectorNamesUtils } from '../utils/connector-names.utils';
import { TriedCredentials } from '../vendors/tried-credentials.service';
import { VendorHttpUtils } from '../vendors/vendor-http.utils';
import { McpProbeClient } from './mcp-probe.client';
import type {
  ApiCheck,
  ApiCheckResult,
  KeyedApiCheck,
  ProbeOutcome,
  ProbeVerdict,
} from './probes.interface';
import { ApiVerdictsUtils } from './utils/api-verdicts.utils';
import { OptionalUtils } from '../../common/utils/optional.utils';
import { McpVerdictsUtils } from './utils/mcp-verdicts.utils';
import { AgentMcpCheckUtils } from './utils/agent-mcp-check.utils';
import { AGENT_MCP_REFUSED_STATUSES } from './probes.constants';
import { RunConnectorPartsUtils } from '../utils/run-connector-parts.utils';

// The connection test: a connector tested the way the agents will use it, its outcome recorded on the
// connector, and what it says of a stored credential on the credential. Every check of an API is built
// from the registries of the ports, never from a vendor's class.
@Injectable()
export class ConnectorProbesService {
  // How a connector is checked, by who authorizes it.
  private readonly probes: Record<
    ConnectorAuthMode,
    (connector: ConnectorForUse) => Promise<ProbeVerdict>
  > = {
    harness: (connector) => this.probeHarnessServer(connector),
    credential: (connector) => this.probeCredential(connector),
  };

  // How a stored credential is checked, by what it reaches.
  private readonly credentialProbes: Record<
    ConnectorKind,
    (connector: ConnectorForUse, credential: StoredCredential) => Promise<ProbeVerdict>
  > = {
    api: (connector, credential) => this.probeApi(connector, credential),
    mcp: (connector, credential) => this.probeMcp(connector, credential),
  };

  // The checks of the built-in API connectors, by their key: every code host and every CI provider
  // of the connector of its credential, as their registries hold them — GitHub's card brings both.
  // Nothing here names a vendor: a new adapter brings its check.
  private readonly apiChecks: ReadonlyMap<
    string,
    readonly ((connector: ConnectorForUse) => ApiCheck)[]
  >;

  constructor(
    private readonly connectors: ConnectorRepository,
    private readonly credentials: CredentialsService,
    private readonly harnesses: HarnessesService,
    @Inject(CODE_HOSTS) codeHosts: readonly CodeHost[],
    @Inject(CI_PROVIDERS) ciProviders: readonly CiProvider[],
    private readonly mcpProbe: McpProbeClient,
    private readonly catalogue: ConnectorCatalogueUtils,
    private readonly headers: AuthHeadersUtils,
    private readonly names: ConnectorNamesUtils,
    private readonly problems: CredentialProblemUtils,
    private readonly trackers: TicketTrackersService,
    private readonly verdicts: McpVerdictsUtils,
    private readonly errors: ErrorUtils,
    private readonly http: VendorHttpUtils,
    private readonly apiVerdicts: ApiVerdictsUtils,
    private readonly optional: OptionalUtils,
    private readonly parts: RunConnectorPartsUtils,
    private readonly agentMcpChecks: AgentMcpCheckUtils,
    private readonly tried: TriedCredentials,
  ) {
    const checks: KeyedApiCheck[] = codeHosts
      .map((host): KeyedApiCheck => ({
        key: host.connectorKey,
        check: (connector) => ({
          call: async () =>
            host.checkAccess(
              connector,
              await this.connectors.enabledCodeHostRepo(connector, host.connectorKey),
            ),
          refusedStatuses: host.refusedStatuses,
        }),
      }))
      .concat(
        ciProviders.map((provider): KeyedApiCheck => ({
          key: provider.connectorKey,
          check: (connector) => ({
            call: async () =>
              provider.checkAccess(
                connector,
                await this.connectors.enabledCodeHostRepo(connector, provider.connectorKey),
              ),
            refusedStatuses: provider.refusedStatuses,
          }),
        })),
      );
    this.apiChecks = new Map(
      Array.from(new Set(checks.map(({ key }) => key)), (key) => [
        key,
        checks.filter((each) => each.key === key).map(({ check }) => check),
      ]),
    );
  }

  // Tests the connector the way the agents will use it, and stores the outcome.
  async check(owner: OwnerRef, id: string): Promise<void> {
    const connector = await this.forUseOrThrow(owner, id);
    await this.recordOn(connector, await this.verdictOf(connector));
  }

  // What a test of the connector finds, the way the agents will use it, with the credential it carries:
  // nothing recorded.
  verdictOf(connector: ConnectorForUse): Promise<ProbeVerdict> {
    return this.probes[connector.authMode](connector);
  }

  // What a test finds with the credential the connector carries, not stored yet (D223): the vendors'
  // clients, which read their connection by the connector's key, are given that credential for this
  // call alone.
  verdictWith(connector: ConnectorForUse): Promise<ProbeVerdict> {
    return this.tried.during(connector, () => this.verdictOf(connector));
  }

  // A verdict recorded: its outcome on the connector, its validation on the credential it carries —
  // each only while the credential still holds the secret the test read (`recordValidation`).
  async recordOn(connector: ConnectorForUse, verdict: ProbeVerdict): Promise<void> {
    await this.recordValidation(connector.credential, verdict);
    await this.connectors.recordStatus(connector, connector.id, verdict.outcome, new Date());
  }

  // What the test says of the credential it read, on it; nothing when it says nothing, or with none.
  private async recordValidation(
    credential: StoredCredential | null,
    { outcome, validation }: ProbeVerdict,
  ): Promise<void> {
    if (credential === null || validation === null) return;
    await this.credentials.recordValidation({
      credential,
      status: validation,
      message: outcome.message,
    });
  }

  private async forUseOrThrow(owner: OwnerRef, id: string): Promise<ConnectorForUse> {
    return assertFound(
      await this.connectors.findForUseById(owner, id),
      () => new ConnectorNotFound(id),
    );
  }

  // Test connection of a server the harness authorizes: what the member's Runner last reported of it,
  // never a CLI run here.
  private async probeHarnessServer(connector: ConnectorForUse): Promise<ProbeVerdict> {
    return { outcome: await this.harnessServerOutcome(connector), validation: null };
  }

  private async harnessServerOutcome(connector: ConnectorForUse): Promise<ProbeOutcome> {
    const harness = await this.harnesses.readiness(connector);
    if (!harness.ok) {
      return { status: harness.status, message: harness.message };
    }
    const result = harness.descriptor.serverStatusOf({
      servers: harness.servers,
      name: this.names.harnessNameOf(connector),
      binaryPath: harness.binaryPath,
    });
    return { status: result.ok ? 'ok' : 'error', message: result.message };
  }

  // A refused credential does not block a new check: the check is how it gets cleared.
  private async probeCredential(connector: ConnectorForUse): Promise<ProbeVerdict> {
    const problem = this.problems.problemOf({
      connectorName: connector.name,
      credential: connector.credential,
      includeRefusal: false,
      now: new Date(),
    });
    const credential = connector.credential;
    return problem || !credential
      ? { outcome: { status: 'error', message: problem ?? 'No credential' }, validation: null }
      : this.credentialProbes[connector.kind](connector, credential);
  }

  // The server's tools, listed with the credential as headers; what they say of the credential is the
  // verdicts' table (McpVerdictsUtils).
  private async probeMcp(
    connector: ConnectorForUse,
    credential: StoredCredential,
  ): Promise<ProbeVerdict> {
    if (!connector.url) {
      return { outcome: { status: 'error', message: 'No MCP server URL' }, validation: null };
    }
    const result = await this.mcpProbe.probe({
      url: connector.url,
      headers: this.headers.build({
        scheme: connector.authScheme,
        username: credential.username,
        secret: this.credentials.secretOf(credential),
      }),
    });
    return this.verdicts.of({ result, minimum: this.catalogue.minimumToolsOf(connector.key) });
  }

  // The checks of an API connector, all of them: a site of a tracker's by its tracker's adapter,
  // a built-in one's by every adapter of its key, and the agents' MCP server of its vendor the test
  // asks (D166); a connector a human adds is an MCP server, or a site of a tracker, so none is left
  // without one but a tracker the service has no adapter for.
  private probeApi(
    connector: ConnectorForUse,
    credential: StoredCredential,
  ): Promise<ProbeVerdict> {
    const checks = this.optional
      .listOf(this.trackerCheckOf(connector))
      .concat((this.apiChecks.get(connector.key) ?? []).map((check) => check(connector)))
      .concat(this.optional.listOf(this.agentMcpCheckOf(connector, credential)));
    return checks.length > 0 ? this.probeWith(checks) : this.noProbe(connector);
  }

  private trackerCheckOf(connector: ConnectorForUse): ApiCheck | null {
    const tracker = connector.tracker === null ? null : this.trackers.of(connector.tracker);
    return (
      tracker && {
        call: () => tracker.checkAccess(connector, connector.key),
        refusedStatuses: tracker.refusedStatuses,
      }
    );
  }

  // The agents' MCP server of the API, when the test asks it (D166): its tools listed the way a session
  // reaches it, with its headers and the credential's — decrypted here, sent to the server alone —; a
  // 401 or a 403 refuses the token, since the agents can then do nothing through it.
  private agentMcpCheckOf(
    connector: ConnectorForUse,
    credential: StoredCredential,
  ): ApiCheck | null {
    const server = this.catalogue.testedAgentMcpOf(connector);
    return (
      server && {
        call: async () =>
          this.agentMcpChecks.messageOf(
            connector.name,
            await this.mcpProbe.probe({
              url: server.url,
              headers: this.parts.headersOf(
                server.headers,
                this.headers.build({
                  scheme: connector.authScheme,
                  username: credential.username,
                  secret: this.credentials.secretOf(credential),
                }),
              ),
            }),
          ),
        refusedStatuses: AGENT_MCP_REFUSED_STATUSES,
      }
    );
  }

  private noProbe(connector: ConnectorForUse): Promise<ProbeVerdict> {
    return Promise.resolve({
      outcome: { status: 'error', message: `${connector.name} cannot be tested` },
      validation: null,
    });
  }

  // Every check of the connector, their outcomes joined (ApiVerdictsUtils): what they say of the
  // credential is the verdicts' table.
  private async probeWith(checks: readonly ApiCheck[]): Promise<ProbeVerdict> {
    const results = await Promise.all(checks.map((check) => this.resultOf(check)));
    return this.apiVerdicts.of(results);
  }

  // An API answers or not: a refusal is a status its adapter says refuses the credential. Any other
  // failure — not reachable, a timeout, a 5xx, a permission missing on one repository — says nothing
  // about the credential.
  private async resultOf({ call, refusedStatuses }: ApiCheck): Promise<ApiCheckResult> {
    try {
      return { ok: true, refused: false, message: await call() };
    } catch (error) {
      return {
        ok: false,
        refused: error instanceof VendorError && this.http.isRefused(error.status, refusedStatuses),
        message: this.errors.messageOf(error),
      };
    }
  }
}

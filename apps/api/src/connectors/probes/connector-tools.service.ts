import { Injectable } from '@nestjs/common';
import { assertFound } from '../../common/assert';
import { OptionalUtils } from '../../common/utils/optional.utils';
import { CredentialsService } from '../../credentials/credentials.service';
import { CredentialProblemUtils } from '../../credentials/utils/credential-problem.utils';
import type { OwnerRef } from '../../tenancy/tenancy.interface';
import { ConnectorRepository } from '../connector.repository';
import { ConnectorHasNoCredential, ConnectorNotFound } from '../connectors.errors';
import type { AgentMcpServer, ConnectorForUse } from '../connectors.interface';
import { IntegrationsUtils } from '../integrations/utils/integrations.utils';
import { AuthHeadersUtils } from '../utils/auth-headers.utils';
import { ConnectorCatalogueUtils } from '../utils/connector-catalogue.utils';
import { RunConnectorPartsUtils } from '../utils/run-connector-parts.utils';
import { McpProbeClient } from './mcp-probe.client';
import type { ConnectorTools, McpProbeResult, ToolListingFacts } from './probes.interface';
import { ToolListingUtils } from './utils/tool-listing.utils';

// A connector's tools, read now from its server the way a session reaches it (D155): its MCP
// server — an MCP connector's own, an API's vendor's (GitHub's) — asked once with its stored
// credential, and nothing stored, nothing recorded on the connector or its credential, which the
// connection test alone does (ConnectorProbesService). A server that cannot be asked, or does not
// answer, gives the code's list of the integrations on it, and why (ToolListingUtils).
@Injectable()
export class ConnectorToolsService {
  constructor(
    private readonly connectors: ConnectorRepository,
    private readonly credentials: CredentialsService,
    private readonly problems: CredentialProblemUtils,
    private readonly headers: AuthHeadersUtils,
    private readonly parts: RunConnectorPartsUtils,
    private readonly catalogue: ConnectorCatalogueUtils,
    private readonly integrations: IntegrationsUtils,
    private readonly mcpProbe: McpProbeClient,
    private readonly listing: ToolListingUtils,
    private readonly optional: OptionalUtils,
  ) {}

  async toolsOf(owner: OwnerRef, id: string): Promise<ConnectorTools> {
    const connector = assertFound(
      await this.connectors.findForUseById(owner, id),
      () => new ConnectorNotFound(id),
    );
    // A refused credential is asked again, as the connection test asks it: the server says now.
    const facts: ToolListingFacts = {
      connector,
      server: this.parts.serverOf(connector, this.catalogue.agentMcpOf(connector)),
      problem: this.problems.problemOf({
        connectorName: connector.name,
        credential: connector.credential,
        includeRefusal: false,
        now: new Date(),
      }),
    };
    const before = this.listing.missBeforeProbe(facts);
    // At most once: only when nothing kept the server from being asked.
    const probes = await Promise.all(
      this.optional
        .itemsWhen(before === null, this.optional.listOf(facts.server))
        .map((server) => this.probe(connector, server)),
    );
    const probe = probes[0] ?? null;
    return this.listing.answerOf({
      miss:
        before ??
        this.optional.listOf(probe).map((result) => this.listing.missOfProbe(result))[0] ??
        null,
      probe,
      integrationTools: this.integrations.toolsOnServer(connector.key),
    });
  }

  // The server's tools, listed with its headers and the credential's: the secret is decrypted here
  // only, and its headers leave this method for the server alone — never logged nor answered.
  private async probe(connector: ConnectorForUse, server: AgentMcpServer): Promise<McpProbeResult> {
    const credential = assertFound(
      connector.credential,
      () => new ConnectorHasNoCredential(connector.name),
    );
    return this.mcpProbe.probe({
      url: server.url,
      headers: this.parts.headersOf(
        server.headers,
        this.headers.build({
          scheme: connector.authScheme,
          username: credential.username,
          secret: this.credentials.secretOf(credential),
        }),
      ),
    });
  }
}

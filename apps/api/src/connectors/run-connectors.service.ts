import { Injectable } from '@nestjs/common';
import { assertFound } from '../common/assert';
import { CredentialsService } from '../credentials/credentials.service';
import { CredentialProblemUtils } from '../credentials/utils/credential-problem.utils';
import { ConnectorRepository } from './connector.repository';
import { ConnectorHasNoCredential } from './connectors.errors';
import type {
  ConnectorForUse,
  RunConnectorContext,
  RunConnectorPart,
  RunConnectors,
  RunConnectorsInput,
} from './connectors.interface';
import type { ConnectorAuthMode } from './connectors.types';
import { AuthHeadersUtils } from './utils/auth-headers.utils';
import { ConnectorCatalogueUtils } from './utils/connector-catalogue.utils';
import { ConnectorNamesUtils } from './utils/connector-names.utils';
import { RunConnectorPartsUtils } from './utils/run-connector-parts.utils';

// What a run's session gets of its owner's connectors: the MCP servers to add to its configuration,
// the names the harness knows the others by, and what keeps it from starting.
@Injectable()
export class RunConnectorsService {
  // What a connector brings to a run, by who authorizes it.
  private readonly runParts: Record<
    ConnectorAuthMode,
    (connector: ConnectorForUse, context: RunConnectorContext) => RunConnectorPart
  > = {
    harness: (connector, context) => this.harnessPart(connector, context),
    credential: (connector, context) => this.credentialPart(connector, context),
  };

  constructor(
    private readonly connectors: ConnectorRepository,
    private readonly credentials: CredentialsService,
    private readonly headers: AuthHeadersUtils,
    private readonly names: ConnectorNamesUtils,
    private readonly problems: CredentialProblemUtils,
    private readonly parts: RunConnectorPartsUtils,
    private readonly catalogue: ConnectorCatalogueUtils,
  ) {}

  // What a run needs from its connectors: the MCP servers to add, the tool names, and what blocks it.
  // A server the harness authorizes is read from what the owner's Runner reported of it.
  async resolveForRun({
    owner,
    keys,
    agentKeys,
    descriptor,
    servers,
    binaryPath,
  }: RunConnectorsInput): Promise<RunConnectors> {
    const connectors = await this.connectors.findManyForUse(owner, keys);
    const context: RunConnectorContext = {
      agentKeys,
      descriptor,
      servers,
      binaryPath,
      now: new Date(),
    };
    const result: RunConnectors = { mcpServers: {}, harnessNames: {}, blockers: [] };
    for (const key of keys) {
      const connector = connectors.find((candidate) => candidate.key === key);
      const part = connector
        ? this.runParts[connector.authMode](connector, context)
        : { blocker: `The connector ${key} does not exist` };
      this.parts.addTo(result, key, part);
    }
    return result;
  }

  private harnessPart(
    connector: ConnectorForUse,
    { descriptor, servers, binaryPath }: RunConnectorContext,
  ): RunConnectorPart {
    const name = this.names.harnessNameOf(connector);
    return this.parts.harnessPartOf(name, descriptor.serverStatusOf({ servers, name, binaryPath }));
  }

  // A stored credential: an API is called by this service, an MCP server gets the credential as
  // headers in the run's configuration (RunConnectorPartsUtils). The secret is decrypted only for a
  // server that joins the run.
  private credentialPart(
    connector: ConnectorForUse,
    context: RunConnectorContext,
  ): RunConnectorPart {
    return this.parts.credentialPartOf({
      connector,
      server: this.parts.serverOf(
        connector,
        this.catalogue.agentMcpFor(connector, context.agentKeys),
      ),
      problem: this.problems.problemOf({
        connectorName: connector.name,
        credential: connector.credential,
        includeRefusal: true,
        now: context.now,
      }),
      headers: () => this.headersOf(connector),
    });
  }

  // Asked only of a connector whose credential joins the run (RunConnectorPartsUtils).
  private headersOf(connector: ConnectorForUse): Record<string, string> {
    const credential = assertFound(
      connector.credential,
      () => new ConnectorHasNoCredential(connector.name),
    );
    return this.headers.build({
      scheme: connector.authScheme,
      username: credential.username,
      secret: this.credentials.secretOf(credential),
    });
  }
}

import { Module, type DynamicModule, type Provider, type Type } from '@nestjs/common';
import { HarnessesModule } from '../harnesses/harnesses.module';
import type { CiLogReader } from './ci/ci-log-reader.port';
import type { CiProvider } from './ci/ci-provider.port';
import type { CodeHost } from './code-hosts/code-host.port';
import { CiLogReadersService } from './ci/ci-log-readers.service';
import { CiProvidersService } from './ci/ci-providers.service';
import { CodeHostsService } from './code-hosts/code-hosts.service';
import { RepositoryGroupsUtils } from './code-hosts/utils/repository-groups.utils';
import { ConnectorMapper } from './connector.mapper';
import type { ConnectorPlugin } from './connector-plugin.interface';
import { ConnectorRepository } from './connector.repository';
import { CI_LOG_READERS, CI_PROVIDERS } from './ci/ci.constants';
import { CODE_HOSTS } from './code-hosts/code-hosts.constants';
import { CONNECTOR_CATALOGUE, CONNECTOR_INTEGRATIONS } from './connectors.constants';
import { TICKET_TRACKERS } from './trackers/trackers.constants';
import { ConnectorsController } from './connectors.controller';
import { ConnectorsService } from './connectors.service';
import { ConnectorHealthService } from './connector-health.service';
import { RunConnectorsService } from './run-connectors.service';
import { ConnectorProbesService } from './probes/connector-probes.service';
import { ConnectorToolsService } from './probes/connector-tools.service';
import { ToolListingUtils } from './probes/utils/tool-listing.utils';
import { ApiVerdictsUtils } from './probes/utils/api-verdicts.utils';
import { McpVerdictsUtils } from './probes/utils/mcp-verdicts.utils';
import { AgentMcpCheckUtils } from './probes/utils/agent-mcp-check.utils';
import { ConnectorCatalogueUtils } from './utils/connector-catalogue.utils';
import { RunConnectorPartsUtils } from './utils/run-connector-parts.utils';
import { CredentialsModule } from '../credentials/credentials.module';
import { McpProbeClient } from './probes/mcp-probe.client';
import { McpCauseUtils } from './probes/utils/mcp-cause.utils';
import type { TicketTracker } from './trackers/ticket-tracker.port';
import { TicketTrackersService } from './trackers/ticket-trackers.service';
import { PrismaConnectorRepository } from './prisma/prisma-connector.repository';
import { AuthHeadersUtils } from './utils/auth-headers.utils';
import { VendorHttpUtils } from './vendors/vendor-http.utils';
import { VendorFailureSentencesUtils } from './vendors/utils/vendor-failure-sentences.utils';
import { HeardCommentsUtils } from './vendors/utils/heard-comments.utils';
import { VendorAbsenceUtils } from './vendors/utils/vendor-absence.utils';
import { VendorFailureUtils } from './utils/vendor-failure.utils';
import { VendorConnections } from './vendors/vendor-connections.port';
import { StoredVendorConnections } from './vendors/stored-vendor-connections.adapter';
import { TriedCredentials } from './vendors/tried-credentials.service';
import { ConnectorNamesUtils } from './utils/connector-names.utils';
import { ConnectorRulesUtils } from './utils/connector-rules.utils';
import { IntegrationsUtils } from './integrations/utils/integrations.utils';
import { TrackerSitesUtils } from './trackers/utils/tracker-sites.utils';
import { TrackerSprintsUtils } from './trackers/utils/tracker-sprints.utils';

// What every connector shares, whichever vendors are plugged in.
const CORE_PROVIDERS: Provider[] = [
  ConnectorsService,
  RunConnectorsService,
  ConnectorHealthService,
  ConnectorProbesService,
  ConnectorToolsService,
  TicketTrackersService,
  CodeHostsService,
  RepositoryGroupsUtils,
  CiProvidersService,
  CiLogReadersService,
  McpProbeClient,
  McpCauseUtils,
  ConnectorMapper,
  ApiVerdictsUtils,
  McpVerdictsUtils,
  AgentMcpCheckUtils,
  ToolListingUtils,
  ConnectorCatalogueUtils,
  RunConnectorPartsUtils,
  AuthHeadersUtils,
  VendorHttpUtils,
  VendorFailureSentencesUtils,
  HeardCommentsUtils,
  VendorAbsenceUtils,
  VendorFailureUtils,
  ConnectorNamesUtils,
  ConnectorRulesUtils,
  IntegrationsUtils,
  TrackerSitesUtils,
  TrackerSprintsUtils,
  TriedCredentials,
  { provide: ConnectorRepository, useClass: PrismaConnectorRepository },
  { provide: VendorConnections, useClass: StoredVendorConnections },
];

// The adapters of one port, every plug-in's in the order of the list: a registry the services read.
const portOf = <T>(token: symbol, adapters: readonly Type<T>[]): Provider => ({
  provide: token,
  useFactory: (...instances: T[]): T[] => instances,
  inject: Array.from(adapters),
});

// The Integrations context (CONTEXT.md): the connectors, their credentials and tests, and the ports
// the rest of the service reads a vendor through. The vendors are plug-ins (ConnectorPlugin), given
// as an explicit list, once, by the AppModule (CONNECTOR_PLUGINS): the module is global, so the
// modules that read a port or the connectors import nothing.
@Module({})
export class ConnectorsModule {
  static forPlugins(plugins: readonly ConnectorPlugin[]): DynamicModule {
    return {
      module: ConnectorsModule,
      global: true,
      imports: [CredentialsModule, HarnessesModule],
      controllers: [ConnectorsController],
      providers: CORE_PROVIDERS.concat(
        plugins.flatMap((plugin) => plugin.providers),
        [
          portOf<CodeHost>(
            CODE_HOSTS,
            plugins.flatMap((plugin) => plugin.codeHosts),
          ),
          portOf<TicketTracker>(
            TICKET_TRACKERS,
            plugins.flatMap((plugin) => plugin.ticketTrackers),
          ),
          portOf<CiProvider>(
            CI_PROVIDERS,
            plugins.flatMap((plugin) => plugin.ciProviders),
          ),
          portOf<CiLogReader>(
            CI_LOG_READERS,
            plugins.flatMap((plugin) => plugin.ciLogReaders),
          ),
          {
            provide: CONNECTOR_CATALOGUE,
            useValue: plugins.flatMap((plugin) => plugin.connectors),
          },
          {
            provide: CONNECTOR_INTEGRATIONS,
            useValue: plugins.flatMap((plugin) => plugin.integrations),
          },
        ],
      ),
      exports: [
        ConnectorsService,
        ConnectorCatalogueUtils,
        RunConnectorsService,
        ConnectorHealthService,
        CodeHostsService,
        RepositoryGroupsUtils,
        VendorFailureUtils,
        CiProvidersService,
        CiLogReadersService,
        TicketTrackersService,
        TrackerSprintsUtils,
        IntegrationsUtils,
        // The Policy's page (D155): a connector's tools read live, and the names a harness gives them.
        ConnectorToolsService,
        ConnectorNamesUtils,
        CI_PROVIDERS,
      ],
    };
  }
}

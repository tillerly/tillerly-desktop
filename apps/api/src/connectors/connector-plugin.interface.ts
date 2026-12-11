import type { Provider, Type } from '@nestjs/common';
import type { CiLogReader } from './ci/ci-log-reader.port';
import type { CiProvider } from './ci/ci-provider.port';
import type { CodeHost } from './code-hosts/code-host.port';
import type { CatalogueConnector } from './connectors.interface';
import type { Integration } from './integrations/integrations.interface';
import type { TicketTracker } from './trackers/ticket-tracker.port';

// A provider's plug-in: everything the service knows of one vendor, from its own folder
// (providers/<vendor>/<vendor>.plugin.ts, D130) — its adapters of each port, its MCP servers —, and
// one line in the explicit list ConnectorsModule.forPlugins is given (CONNECTOR_PLUGINS,
// providers/providers.ts). Nothing outside its folder names it.
// This is not a contract file: the dashboard never imports it, because it names classes.
export interface ConnectorPlugin {
  // Its connectors, as the catalogue ensures them for every member, in this order (D30), with what
  // the dashboard says of each.
  connectors: readonly CatalogueConnector[];
  // The roles of a project its connectors fill: the tools of each by access, and the guide its
  // prompts read (its file in the provider's prompts/).
  integrations: readonly Integration[];
  // Its classes: its adapters, and the mappers and utils they need of their own.
  providers: readonly Provider[];
  // Its adapters, by the port each implements: what CODE_HOSTS, TICKET_TRACKERS and CI_PROVIDERS
  // are built from. Each is one of its providers.
  codeHosts: readonly Type<CodeHost>[];
  ticketTrackers: readonly Type<TicketTracker>[];
  ciProviders: readonly Type<CiProvider>[];
  // Its adapters that read a CI's logs over REST (D163): what CI_LOG_READERS is built from. Empty for
  // a provider whose logs a Fix the build session reads through its vendor MCP server (GitHub, GitLab).
  ciLogReaders: readonly Type<CiLogReader>[];
}

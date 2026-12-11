import { CONNECTOR_PLUGINS } from '../../src/providers/providers';
import type { CatalogueConnector } from '../../src/connectors/connectors.interface';
import type { Integration } from '../../src/connectors/integrations/integrations.interface';

// The catalogue and the integrations the AppModule's plug-ins bring, as ConnectorsModule.forPlugins
// provides them: what a test builds a service over.
export const CATALOGUE: readonly CatalogueConnector[] = CONNECTOR_PLUGINS.flatMap(
  (plugin) => plugin.connectors,
);

export const INTEGRATIONS: readonly Integration[] = CONNECTOR_PLUGINS.flatMap(
  (plugin) => plugin.integrations,
);

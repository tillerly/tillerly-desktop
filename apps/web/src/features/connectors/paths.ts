import { ALERT_LINKS } from '@tillerly/contracts/overview/overview.constants';

// The page of the connectors feature: the page the API's alerts send the member to when a
// connector or its credential needs them.
export const CONNECTORS_PATH = ALERT_LINKS.connectors;

// A connector chosen on Connectors, configured in the detail pane.
export const CONNECTOR_ROUTE = `${CONNECTORS_PATH}/:id`;

export const connectorPath = (id: string): string => `${CONNECTORS_PATH}/${id}`;

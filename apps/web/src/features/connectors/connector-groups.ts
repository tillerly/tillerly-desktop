import type {
  ConnectorGroup,
  ConnectorView,
} from '@tillerly/contracts/connectors/connectors.types';
import { CONNECTOR_GROUPS } from '@tillerly/contracts/connectors/connectors.constants';
import { blocks } from './connector-state';

// The groups of the Connectors page and its first connector: the connectors in the contract's
// groups (`groupsOf`), the order the page lists them in, and where the page goes with none in the
// URL — the first that blocks runs (`firstConnectorOf`).
export interface ConnectorsOfGroup {
  group: ConnectorGroup;
  connectors: ConnectorView[];
}

// The connectors in the groups of the page, in the contract's order, each in the API's order
// (built-in first, then by name); a group with none is not shown.
export const groupsOf = (connectors: readonly ConnectorView[]): ConnectorsOfGroup[] =>
  CONNECTOR_GROUPS.map((group) => ({
    group,
    connectors: connectors.filter((connector) => connector.group === group),
  })).filter((entry) => entry.connectors.length > 0);

// The connectors as the page lists them, group after group.
export const listedOrderOf = (connectors: readonly ConnectorView[]): ConnectorView[] =>
  groupsOf(connectors).flatMap((entry) => entry.connectors);

// Where Connectors goes with none in the URL: the first that blocks runs, else the first
// listed; none while there is none, or while they are read.
export const firstConnectorOf = (
  connectors: readonly ConnectorView[] = [],
): ConnectorView | null => {
  const listed = listedOrderOf(connectors);
  return listed.find(blocks) ?? listed[0] ?? null;
};

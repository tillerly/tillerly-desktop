import { workspace } from '@/lib/i18n/en/workspace';
import { isKeyOf } from '@/lib/i18n/keys';
import type { ConnectorView } from '@tillerly/contracts/connectors/connectors.types';

const { ticketsKey } = workspace.configure;

type TicketsKey = keyof typeof ticketsKey;

// What a Tickets connector reads its tickets in, as its plug-in names it in the catalogue
// (ConnectorGuidance.ticketsKey): a project key, an Issues repository. A connector a human added, or a
// key the bundle lacks, says a project key. Nothing here knows a vendor.
const ticketsKeyOf = (connectors: readonly ConnectorView[], connectorId: string): TicketsKey => {
  const key =
    connectors.find((connector) => connector.id === connectorId)?.guidance.ticketsKey ?? null;
  return isKeyOf(ticketsKey, key) ? key : 'projectKey';
};

// What the project's form calls the project a Tickets connector reads its tickets in, and the hint
// under it, as the connector's plug-in names it: nothing here knows a vendor.
//
// What the project's form calls the project a Tickets connector reads its tickets in.
export const ticketsKeyLabelOf = (
  connectors: readonly ConnectorView[],
  connectorId: string,
): `configure.ticketsKey.${TicketsKey}` =>
  `configure.ticketsKey.${ticketsKeyOf(connectors, connectorId)}`;

// What the project's form says under it: what an empty one reads — the repository's own issues, or nothing.
export const ticketsKeyHintOf = (
  connectors: readonly ConnectorView[],
  connectorId: string,
): `configure.ticketsKeyHint.${TicketsKey}` =>
  `configure.ticketsKeyHint.${ticketsKeyOf(connectors, connectorId)}`;

import { ticketsKeyOf, type TicketsKey } from '@/lib/tickets-key';
import type { ConnectorView } from '@tillerly/contracts/connectors/connectors.types';

// What a Tickets connector reads its tickets in (TicketsKey), by the connector chosen: nothing here
// knows a vendor.
export const ticketsKeyOfConnector = (
  connectors: readonly ConnectorView[],
  connectorId: string,
): TicketsKey =>
  ticketsKeyOf(
    connectors.find((connector) => connector.id === connectorId)?.guidance.ticketsKey ?? null,
  );

// What the project's form calls the project a Tickets connector reads its tickets in, and the hint
// under it, as the connector's plug-in names it: nothing here knows a vendor.
//
// What the project's form calls the project a Tickets connector reads its tickets in.
export const ticketsKeyLabelOf = (
  connectors: readonly ConnectorView[],
  connectorId: string,
): `configure.ticketsKey.${TicketsKey}` =>
  `configure.ticketsKey.${ticketsKeyOfConnector(connectors, connectorId)}`;

// What the project's form says under it: what an empty one reads — the repository's own issues, or nothing.
export const ticketsKeyHintOf = (
  connectors: readonly ConnectorView[],
  connectorId: string,
): `configure.ticketsKeyHint.${TicketsKey}` =>
  `configure.ticketsKeyHint.${ticketsKeyOfConnector(connectors, connectorId)}`;

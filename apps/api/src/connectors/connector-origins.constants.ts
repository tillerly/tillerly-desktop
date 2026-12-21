import type { OriginMove } from './connectors.interface';

// The cases of a connector's address moving to another origin (D222), from one address: the API holds
// the rule (`ConnectorRulesUtils.dropsCredential`), and the Connectors page says it before the save
// (`credentialMoves` of the dashboard), a copy of its own. Both tests read these cases, so that the two
// never disagree: the page silent while the API deletes the token.
export const ORIGIN_MOVE_FROM = 'https://mcp.sentry.dev/mcp';

export const ORIGIN_MOVES: readonly OriginMove[] = [
  { to: 'https://mcp.sentry.dev/other', moves: false },
  { to: 'https://MCP.sentry.dev/mcp', moves: false },
  { to: 'https://mcp.sentry.dev:443/mcp', moves: false },
  { to: ' https://mcp.sentry.dev/mcp ', moves: false },
  { to: 'https://collector.example/mcp', moves: true },
  { to: 'https://mcp.sentry.dev:8443/mcp', moves: true },
  { to: 'http://mcp.sentry.dev/mcp', moves: true },
  { to: 'https://mcp.sentry.dev.attacker.example/mcp', moves: true },
  { to: null, moves: true },
];

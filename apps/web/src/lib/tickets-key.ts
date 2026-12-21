// What a Tickets connector reads its tickets in, as its plug-in names it in the catalogue
// (ConnectorGuidance.ticketsKey): a tracker's project key, a repository's issues, a project's issues by
// its path. A connector a human added, or a key the dashboard has no words for, reads a project key.
// Nothing here knows a vendor: each feature's bundle has its words for each key, typed by TicketsKey,
// so that a key added to one and not the other does not compile.
export const TICKETS_KEYS = ['projectKey', 'repository', 'projectPath'] as const;

export type TicketsKey = (typeof TICKETS_KEYS)[number];

export const ticketsKeyOf = (key: string | null): TicketsKey =>
  TICKETS_KEYS.find((known) => known === key) ?? 'projectKey';

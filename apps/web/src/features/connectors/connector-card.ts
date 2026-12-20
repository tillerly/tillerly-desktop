import type { HealthStatus } from '@tillerly/contracts/common/common.types';
import type { ConnectorKind, ConnectorView } from '@tillerly/contracts/connectors/connectors.types';
import { apiUrlExampleOf } from './connector-help';
import type { ConnectorsKey } from './labels';

// What a connector's card offers, by what the connector is.
//
// The member chooses how an MCP server authenticates. An API connector is called by this
// service, so it needs a stored credential (the API refuses API_CONNECTOR_NEEDS_CREDENTIAL).
export const AUTH_MODE_SWITCHABLE: Record<ConnectorKind, boolean> = { mcp: true, api: false };

// How the card shows a connector's URL, and the words each way reads: a field the member edits, its
// example the words when there is one; or the hosted service it is, read-only, always named by its
// words — the field kept for a server of one's own, which is not supported yet.
interface UrlFieldWords {
  edited: { words?: ConnectorsKey };
  hosted: { words: ConnectorsKey };
}

export type UrlFieldKind = keyof UrlFieldWords;

// A URL field of one way, or of any (a union each way of which says its own words).
export type UrlField<K extends UrlFieldKind = UrlFieldKind> = {
  [P in K]: { kind: P; label: ConnectorsKey } & UrlFieldWords[P];
}[K];

const MCP_URL_FIELD: UrlField = { kind: 'edited', label: 'card.url.mcp' };

type UrlFacts = Pick<ConnectorView, 'kind' | 'tracker' | 'guidance' | 'group'>;

// The API connectors whose plug-in names the words of their URL (ConnectorView.guidance): a code
// host's is the hosted service it is, read-only (GitHub's, GitLab's: gitlab.com only, D162); any
// other's is edited with that example — the CI provider's, whose URL names the organization. A code
// host whose plug-in names none (Bitbucket) shows no URL.
const apiUrlFieldOf = ({ guidance, group }: UrlFacts): UrlField | null => {
  if (guidance.apiUrlExample === null) {
    return null;
  }
  const words = apiUrlExampleOf(guidance);
  if (group === 'code_host' && words !== undefined) {
    return { kind: 'hosted', label: 'card.url.hosted', words };
  }
  return { kind: 'edited', label: 'card.url.api', words };
};

// A site of a tracker, the built-in Jira connector included: its URL is the site its projects
// are read on and link to.
const SITE_URL_FIELD: UrlField = {
  kind: 'edited',
  label: 'card.url.site',
  words: 'card.url.sitePlaceholder',
};

const URL_FIELD: Record<ConnectorKind, (facts: UrlFacts) => UrlField | null> = {
  mcp: () => MCP_URL_FIELD,
  api: (facts) => apiUrlFieldOf(facts) ?? (facts.tracker ? SITE_URL_FIELD : null),
};

// The URL field of a connector stored with a credential, or null when it has none.
export const urlFieldOf = (facts: UrlFacts): UrlField | null => URL_FIELD[facts.kind](facts);

// Whether the member edits a connector's URL on its card, and its form sends it.
export const urlEdited = (facts: UrlFacts): boolean => urlFieldOf(facts)?.kind === 'edited';

// A site of a tracker with no URL: the projects that chose it are not read until it has one.
export const needsSite = ({ tracker, url }: Pick<ConnectorView, 'tracker' | 'url'>): boolean =>
  tracker !== null && !url;

// The message of the last check, in the destructive colour when it found a problem.
export const STATUS_MESSAGE_CLASS: Record<HealthStatus, string> = {
  ok: 'text-sm',
  unknown: 'text-sm',
  error: 'text-sm text-destructive',
};

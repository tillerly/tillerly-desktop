import type { HealthStatus } from '@tillerly/contracts/common/common.types';
import type { ConnectorKind, ConnectorView } from '@tillerly/contracts/connectors/connectors.types';
import { apiUrlExampleOf } from './connector-help';
import type { ConnectorsKey } from './labels';

// What a connector's card offers, by what the connector is.
//
// The member chooses how an MCP server authenticates. An API connector is called by this
// service, so it needs a stored credential (the API refuses API_CONNECTOR_NEEDS_CREDENTIAL).
export const AUTH_MODE_SWITCHABLE: Record<ConnectorKind, boolean> = { mcp: true, api: false };

export interface UrlField {
  label: ConnectorsKey;
  placeholder?: ConnectorsKey;
}

const MCP_URL_FIELD: UrlField = { label: 'card.url.mcp' };

// Of the API connectors that are no site of a tracker, the ones whose URL is edited here: those
// whose plug-in names an example of it (ConnectorView.guidance) — the CI provider's, whose URL names
// the organization. The code host's URL is not editable here.
const apiUrlFieldOf = (guidance: ConnectorView['guidance']): UrlField | null =>
  guidance.apiUrlExample === null
    ? null
    : { label: 'card.url.api', placeholder: apiUrlExampleOf(guidance) };

// A site of a tracker, the built-in Jira connector included: its URL is the site its projects
// are read on and link to.
const SITE_URL_FIELD: UrlField = {
  label: 'card.url.site',
  placeholder: 'card.url.sitePlaceholder',
};

type UrlFacts = Pick<ConnectorView, 'kind' | 'tracker' | 'guidance'>;

const URL_FIELD: Record<ConnectorKind, (facts: UrlFacts) => UrlField | null> = {
  mcp: () => MCP_URL_FIELD,
  api: ({ guidance, tracker }) => apiUrlFieldOf(guidance) ?? (tracker ? SITE_URL_FIELD : null),
};

// The URL field of a connector stored with a credential, or null when it has none.
export const urlFieldOf = (facts: UrlFacts): UrlField | null => URL_FIELD[facts.kind](facts);

// A site of a tracker with no URL: the projects that chose it are not read until it has one.
export const needsSite = ({ tracker, url }: Pick<ConnectorView, 'tracker' | 'url'>): boolean =>
  tracker !== null && !url;

// The message of the last check, in the destructive colour when it found a problem.
export const STATUS_MESSAGE_CLASS: Record<HealthStatus, string> = {
  ok: 'text-sm',
  unknown: 'text-sm',
  error: 'text-sm text-destructive',
};

import type { ConnectorRole } from '@tillerly/contracts/connectors/integrations/integrations.types';
import type { GroupKey } from '@/lib/i18n/keys';
import type { ConnectorView } from '@tillerly/contracts/connectors/connectors.types';

// The connectors a project's select lists for a role: the ones the code integrates for it, each
// with its label and whether it still lacks a credential, and the hint of a role with none to
// choose.
//
// One connector a project can choose for a role, as its select lists it.
export interface ConnectionOption {
  id: string;
  label: string;
  // A connector that works with a stored credential and has none yet: listed, and said so.
  needsCredential: boolean;
}

const hostOf = (siteUrl: string): string => new URL(siteUrl).host;

// A site of a tracker is told apart by its site; the others by their name.
const LABEL_OF: Record<ConnectorRole, (connector: ConnectorView) => string> = {
  tickets: ({ name, siteUrl }) => (siteUrl === null ? name : `${name} · ${hostOf(siteUrl)}`),
  documentation: ({ name }) => name,
  logs: ({ name }) => name,
};

// The connectors the code integrates for a role: a custom server fills none.
export const optionsFor = (
  connectors: readonly ConnectorView[],
  role: ConnectorRole,
): ConnectionOption[] =>
  connectors
    .filter((connector) => connector.roles.includes(role))
    .map((connector) => ({
      id: connector.id,
      label: LABEL_OF[role](connector),
      needsCredential: connector.authMode === 'credential' && connector.credential === null,
    }));

// What a role with nothing to choose says: a project's tickets need a site added first. The other
// roles are optional, and None says enough.
const EMPTY_HINT: Record<ConnectorRole, GroupKey<'workspace', 'configure'> | null> = {
  tickets: 'configure.noTicketConnector',
  documentation: null,
  logs: null,
};

export const emptyHintOf = (
  role: ConnectorRole,
  options: readonly ConnectionOption[],
): GroupKey<'workspace', 'configure'> | null => (options.length === 0 ? EMPTY_HINT[role] : null);

import type {
  ConnectorAuthMode,
  ConnectorGroup,
} from '@tillerly/contracts/connectors/connectors.types';
import type { ParseKeys } from 'i18next';
import type { GroupKey } from '@/lib/i18n/keys';
import type { PrimaryAction, SecretNote } from './connector-form';
import type { ConnectorBlock, ConnectorStateKind } from './connector-state';

// The Connectors feature's label tables, keys of its bundle: the auth modes, and the page's
// groups, states, footer button and black card. A health, an expiry and a scheme are the
// credentials feature's.
export type ConnectorsKey = ParseKeys<'connectors'>;

// The two ways an MCP server authenticates, as the card's toggle names them.
export const AUTH_MODE: Record<ConnectorAuthMode, ConnectorsKey> = {
  harness: 'authMode.harness',
  credential: 'authMode.credential',
};

// The name of each group of the rows.
export const GROUP_LABEL: Record<ConnectorGroup, GroupKey<'connectors', 'groups'>> = {
  tickets: 'groups.tickets',
  code_host: 'groups.code_host',
  ci: 'groups.ci',
  logs: 'groups.logs',
  documentation: 'groups.documentation',
  other: 'groups.other',
};

// What a row says of its connector's state; expiring is a plural of the days left.
export const STATE_LABEL: Record<ConnectorStateKind, GroupKey<'connectors', 'state'>> = {
  harness: 'state.harness',
  problem: 'state.problem',
  notConnected: 'state.notConnected',
  expired: 'state.expired',
  refused: 'state.refused',
  expiring: 'state.expiring',
  connected: 'state.connected',
  notChecked: 'state.notChecked',
};

// The footer's one button, by what it sends.
export const PRIMARY_LABEL: Record<PrimaryAction, GroupKey<'connectors', 'detail.primary'>> = {
  connect: 'detail.primary.connect',
  replace: 'detail.primary.replace',
  save: 'detail.primary.save',
};

// What the black card says of the credential, by why it blocks.
export const BLOCK_LABEL: Record<
  ConnectorBlock['kind'],
  GroupKey<'connectors', 'detail.blocks'>
> = {
  refused: 'detail.blocks.refused',
  expired: 'detail.blocks.expired',
};

// What the secret's field says under it: the token asked again once the address moves to another
// server (D222), or that the stored one is never shown again.
export const SECRET_NOTE_LABEL: Record<SecretNote, ConnectorsKey> = {
  tokenAgain: 'detail.tokenAgain',
  secretHint: 'detail.secretHint',
};

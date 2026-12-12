import type { HealthStatus } from '@tillerly/contracts/common/common.types';
import type {
  AuthScheme,
  ConnectorAuthMode,
  ConnectorGroup,
} from '@tillerly/contracts/connectors/connectors.types';
import type { ExpiryState } from '@tillerly/contracts/credentials/credentials.types';
import type { ParseKeys } from 'i18next';
import type { ToneLabel } from '@tillerly/ui/molecules/status-tones';
import type { GroupKey } from '@/lib/i18n/keys';
import type { PrimaryAction } from './connector-form';
import type { ConnectorBlock, ConnectorStateKind } from './connector-state';

// The Connectors feature's label tables, keys of its bundle: a health and an expiry as tones
// (also the Harness page's badges), the schemes in the Add form's order, the auth modes, and the
// page's groups, states, footer button and black card.
export type ConnectorsKey = ParseKeys<'connectors'>;

export type StateLabel<K extends ConnectorsKey = ConnectorsKey> = ToneLabel<'connectors', K>;

// The health of a connector, a credential or a harness: the outcome of its last check.
export const HEALTH: Record<HealthStatus, StateLabel> = {
  ok: { tone: 'ok', label: 'health.ok' },
  error: { tone: 'err', label: 'health.error' },
  unknown: { tone: 'neutral', label: 'health.unknown' },
};

// A credential's expiry: expiring needs the member, expired is a problem (the agents stop).
// The labels of expiring and ok are plurals of the days left.
export const EXPIRY: Record<ExpiryState, StateLabel<GroupKey<'connectors', 'expiry'>>> = {
  none: { tone: 'neutral', label: 'expiry.none' },
  ok: { tone: 'ok', label: 'expiry.ok' },
  expiring: { tone: 'needs-you', label: 'expiry.expiring' },
  expired: { tone: 'err', label: 'expiry.expired' },
};

// How the stored secret of each scheme is offered on the Add form, and what its secret is called
// on the credential form. In the order the Add form offers them: the default first.
export const AUTH_SCHEME: Record<AuthScheme, { option: ConnectorsKey; secret: ConnectorsKey }> = {
  bearer: { option: 'authScheme.bearer', secret: 'form.secret.bearer' },
  basic: { option: 'authScheme.basic', secret: 'form.secret.basic' },
  key_pair: { option: 'authScheme.key_pair', secret: 'form.secret.key_pair' },
};

// The keys of an exhaustive Record are exactly the union: the one cast, here.
export const AUTH_SCHEME_OPTIONS = Object.keys(AUTH_SCHEME) as AuthScheme[];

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

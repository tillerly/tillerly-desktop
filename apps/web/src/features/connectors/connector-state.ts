import type { ConnectorView } from '@tillerly/contracts/connectors/connectors.types';
import { date } from '@tillerly/ui/lib/format/format';
import type { GlyphState } from '@tillerly/ui/molecules/StatusGlyph';

// What a connector's row says of it, from what the API answers of it and its credential: no
// field of its own.
export type ConnectorState =
  | { kind: 'harness' }
  | { kind: 'problem' }
  | { kind: 'notConnected' }
  | { kind: 'expired'; day: string }
  | { kind: 'refused'; day: string }
  | { kind: 'expiring'; days: number }
  | { kind: 'connected' }
  | { kind: 'notChecked' };

export type ConnectorStateKind = ConnectorState['kind'];

// Authorized in the harness, it is the harness's to keep: a check that failed is a problem. Stored
// here, the first that holds of: none stored, expired, refused by its last test, expiring, accepted,
// not tested yet.
export const connectorStateOf = ({
  authMode,
  status,
  checkedAt,
  credential,
}: Pick<ConnectorView, 'authMode' | 'status' | 'checkedAt' | 'credential'>): ConnectorState => {
  if (authMode === 'harness') {
    return status === 'error' ? { kind: 'problem' } : { kind: 'harness' };
  }
  if (credential === null) {
    return { kind: 'notConnected' };
  }
  if (credential.expiry.state === 'expired') {
    return { kind: 'expired', day: credential.expiresAt ?? credential.updatedAt };
  }
  if (credential.status === 'error') {
    return { kind: 'refused', day: credential.validatedAt ?? checkedAt ?? credential.updatedAt };
  }
  if (credential.expiry.state === 'expiring') {
    return { kind: 'expiring', days: credential.expiry.daysLeft ?? 0 };
  }
  return credential.status === 'ok' ? { kind: 'connected' } : { kind: 'notChecked' };
};

// The values a state's words read: its day, the days left, the harness's account.
export const stateValuesOf = (state: ConnectorState, account: string) => ({
  account,
  day: 'day' in state ? date(state.day) : '',
  count: 'days' in state ? state.days : 0,
});

// Each state's glyph (D139): red for what stops the runs, the dot for what the member owes soon.
export const STATE_GLYPH: Record<ConnectorStateKind, GlyphState> = {
  harness: 'done',
  problem: 'failed',
  notConnected: 'unset',
  expired: 'failed',
  refused: 'failed',
  expiring: 'needs-you',
  connected: 'done',
  notChecked: 'waiting',
};

// What blocks the runs that need a connector: its credential refused or expired, the day of
// it, and the projects that use it — the API keeps no trace of which runs wait.
export interface ConnectorBlock {
  kind: 'refused' | 'expired';
  day: string;
  projects: readonly string[];
}

export const blockOf = (
  connector: Pick<ConnectorView, 'authMode' | 'status' | 'checkedAt' | 'credential' | 'usedBy'>,
): ConnectorBlock | null => {
  const state = connectorStateOf(connector);
  if (state.kind !== 'refused' && state.kind !== 'expired') {
    return null;
  }
  return { kind: state.kind, day: state.day, projects: connector.usedBy };
};

// A connector that blocks runs comes first when the page opens on none: the one the member
// came for.
export const blocks = (connector: ConnectorView): boolean => blockOf(connector) !== null;

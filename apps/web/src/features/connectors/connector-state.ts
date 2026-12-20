import type { ConnectorView } from '@tillerly/contracts/connectors/connectors.types';
import type { HealthStatus } from '@tillerly/contracts/common/common.types';
import type { CredentialSummary } from '@tillerly/contracts/credentials/credentials.types';
import { calendarDay, date, day } from '@tillerly/ui/lib/format/format';
import type { GlyphState } from '@tillerly/ui/molecules/StatusGlyph';

// What a connector's row says of it, from what the API answers of it and its credential: no
// field of its own.
export type ConnectorState =
  | { kind: 'harness' }
  | { kind: 'problem' }
  | { kind: 'notConnected' }
  // The calendar day of its expiry (YYYY-MM-DD).
  | { kind: 'expired'; day: string }
  // The instant of the test that refused it.
  | { kind: 'refused'; day: string }
  | { kind: 'expiring'; days: number }
  | { kind: 'connected' }
  | { kind: 'notChecked' };

export type ConnectorStateKind = ConnectorState['kind'];

// Authorized in the harness, it is the harness's to keep, as its last check says it: a check that
// failed is a problem, and one never made is not checked yet — never a tick nobody earned (D139).
const HARNESS_STATE: Record<HealthStatus, ConnectorState> = {
  ok: { kind: 'harness' },
  error: { kind: 'problem' },
  unknown: { kind: 'notChecked' },
};

// The day a credential stopped the runs, in words: expired, the calendar day of its expiry — its
// last valid day, never the instant at its end, which a zone east of UTC reads as the next day —;
// refused, the day of the test that refused it, in the person's zone. "1 Jan 2020" both.
const STOPPED_DAY_WORDS: Record<'expired' | 'refused', (day: string) => string> = {
  expired: (calendar) => calendarDay(calendar, 'full'),
  refused: (instant) => date(instant),
};

export const stoppedDayOf = ({ kind, day }: { kind: 'expired' | 'refused'; day: string }): string =>
  STOPPED_DAY_WORDS[kind](day);

// A credential stored here, and when the connector was last checked: what its state is read from.
interface StoredCredential {
  credential: CredentialSummary;
  checkedAt: string | null;
}

// A state of a stored credential: when it holds, and the state it is.
interface StoredRule {
  holds: (stored: StoredCredential) => boolean;
  state: (stored: StoredCredential) => ConnectorState;
}

// Not tested yet: what a stored credential is when no other rule holds.
const NOT_CHECKED: StoredRule = { holds: () => true, state: () => ({ kind: 'notChecked' }) };

// Stored here, the first that holds of: expired (since it expired, or since it was stored), refused by
// its last test (since that test, the connector's last check, or since it was stored), expiring
// (in the days left, none when unknown), accepted, not tested yet.
const STORED_RULES: readonly StoredRule[] = [
  {
    holds: ({ credential }) => credential.expiry.state === 'expired',
    state: ({ credential }) => ({
      kind: 'expired',
      day: day(credential.expiresAt ?? credential.updatedAt),
    }),
  },
  {
    holds: ({ credential }) => credential.status === 'error',
    state: ({ credential, checkedAt }) => ({
      kind: 'refused',
      day: credential.validatedAt ?? checkedAt ?? credential.updatedAt,
    }),
  },
  {
    holds: ({ credential }) => credential.expiry.state === 'expiring',
    state: ({ credential }) => ({ kind: 'expiring', days: credential.expiry.daysLeft ?? 0 }),
  },
  { holds: ({ credential }) => credential.status === 'ok', state: () => ({ kind: 'connected' }) },
  NOT_CHECKED,
];

const storedStateOf = (stored: StoredCredential): ConnectorState =>
  (STORED_RULES.find((rule) => rule.holds(stored)) ?? NOT_CHECKED).state(stored);

// Authorized in the harness, its check's state (HARNESS_STATE); stored here, none stored, or the
// first of STORED_RULES that holds.
export const connectorStateOf = ({
  authMode,
  status,
  checkedAt,
  credential,
}: Pick<ConnectorView, 'authMode' | 'status' | 'checkedAt' | 'credential'>): ConnectorState => {
  if (authMode === 'harness') {
    return HARNESS_STATE[status];
  }
  if (credential === null) {
    return { kind: 'notConnected' };
  }
  return storedStateOf({ credential, checkedAt });
};

// The values a state's words read: its day, the days left, the harness's account.
export const stateValuesOf = (state: ConnectorState, account: string) => ({
  account,
  day: 'day' in state ? stoppedDayOf(state) : '',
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

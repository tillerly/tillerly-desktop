import type { HealthStatus } from '@tillerly/contracts/common/common.types';
import type { AuthScheme } from '@tillerly/contracts/connectors/connectors.types';
import type { ExpiryState } from '@tillerly/contracts/credentials/credentials.types';
import type { ParseKeys } from 'i18next';
import type { ToneLabel } from '@tillerly/ui/molecules/status-tones';
import type { GroupKey } from '@/lib/i18n/keys';

// The credentials feature's label tables, keys of its bundle: a health and an expiry as tones (the
// Connectors and the Harness pages' badges), and the schemes in the Add form's order.
export type CredentialsKey = ParseKeys<'credentials'>;

export type StateLabel<K extends CredentialsKey = CredentialsKey> = ToneLabel<'credentials', K>;

// The health of a connector, a credential or a harness: the outcome of its last check.
export const HEALTH: Record<HealthStatus, StateLabel> = {
  ok: { tone: 'ok', label: 'health.ok' },
  error: { tone: 'err', label: 'health.error' },
  unknown: { tone: 'neutral', label: 'health.unknown' },
};

// A credential's expiry: expiring needs the member, expired is a problem (the agents stop).
// The labels of expiring and ok are plurals of the days left.
export const EXPIRY: Record<ExpiryState, StateLabel<GroupKey<'credentials', 'expiry'>>> = {
  none: { tone: 'neutral', label: 'expiry.none' },
  ok: { tone: 'ok', label: 'expiry.ok' },
  expiring: { tone: 'needs-you', label: 'expiry.expiring' },
  expired: { tone: 'err', label: 'expiry.expired' },
};

// How the stored secret of each scheme is offered on the Add form, and what its secret is called
// on the credential form. In the order the Add form offers them: the default first.
export const AUTH_SCHEME: Record<AuthScheme, { option: CredentialsKey; secret: CredentialsKey }> = {
  bearer: { option: 'authScheme.bearer', secret: 'form.secret.bearer' },
  basic: { option: 'authScheme.basic', secret: 'form.secret.basic' },
  key_pair: { option: 'authScheme.key_pair', secret: 'form.secret.key_pair' },
};

// The keys of an exhaustive Record are exactly the union: the one cast, here.
export const AUTH_SCHEME_OPTIONS = Object.keys(AUTH_SCHEME) as AuthScheme[];

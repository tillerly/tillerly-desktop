import type { HealthStatus } from '@tillerly/contracts/common/common.types';
import type {
  CredentialSummary,
  ExpiryState,
} from '@tillerly/contracts/credentials/credentials.types';
import { day, relative } from '@tillerly/ui/lib/format/format';
import { i18n } from '@/lib/i18n/i18n';
import type { CredentialsKey } from './labels';

// What the summary of a stored credential says and offers.

// An expired or expiring credential is renewed, not replaced: the word says what is owed.
const RENEWS: Record<ExpiryState, boolean> = {
  none: false,
  ok: false,
  expiring: true,
  expired: true,
};

// The rules of a stored credential's summary, on the Connectors and Harness pages: Renew or
// Replace (`replaceActionOf`), whether a test has judged it (`isTested`), and its details line
// (`credentialDetails`).
//
// The action offered on a stored credential: its words, and whether it is filled.
export interface ReplaceAction {
  label: CredentialsKey;
  // Filled when the credential needs the member: expired, expiring or refused.
  variant: 'default' | 'outline';
}

export const replaceActionOf = ({
  expiry,
  status,
}: Pick<CredentialSummary, 'expiry' | 'status'>): ReplaceAction => {
  const renews = RENEWS[expiry.state];
  return {
    label: renews ? 'summary.renew' : 'summary.replace',
    variant: renews || status === 'error' ? 'default' : 'outline',
  };
};

// A credential's health is shown once a connection test has judged it.
export const isTested = (status: HealthStatus): boolean => status !== 'unknown';

// The line under a stored credential: its expiry day (or the advice to set one), the message of
// its last test, and when that test ran.
export const credentialDetails = (
  credential: Pick<CredentialSummary, 'expiresAt' | 'statusMessage' | 'validatedAt'>,
  now = Date.now(),
): string =>
  [
    credential.expiresAt === null
      ? i18n.t('credentials:summary.noExpiryDate')
      : i18n.t('credentials:summary.expiresOn', { day: day(credential.expiresAt) }),
    credential.statusMessage,
    credential.validatedAt === null
      ? null
      : i18n.t('credentials:summary.tested', { when: relative(credential.validatedAt, now) }),
  ]
    .filter((fact): fact is string => Boolean(fact))
    .join(i18n.t('credentials:factSeparator'));

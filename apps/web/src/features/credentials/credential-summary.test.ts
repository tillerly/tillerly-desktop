import { describe, expect, test } from 'vitest';
import { credentialDetails, replaceActionOf } from './credential-summary';
import type { CredentialSummary } from '@tillerly/contracts/credentials/credentials.types';

// Proves the summary of a stored credential: a filled Renew when it expires, a filled Replace
// when refused, an outline one when it works, and its details line, tested or not.
const NOW = Date.parse('2026-10-01T10:00:00Z');

// A stored credential, tested and valid: the fields each test changes given, every other written.
const credentialWith = ({
  expiresAt = '2027-03-31T23:59:59.999Z',
  expiry = { state: 'ok', daysLeft: 182 },
  status = 'ok',
  statusMessage = 'Can read the pull requests of acme/acme-loan-checkout-web',
  validatedAt = '2026-10-01T07:00:00Z',
}: Partial<CredentialSummary> = {}): CredentialSummary => ({
  id: 'cred-bitbucket',
  label: 'Bitbucket token',
  username: 'you@acme.com',
  hint: '••••9f2a',
  expiresAt,
  expiry,
  status,
  statusMessage,
  validatedAt,
  updatedAt: '2026-10-01T07:00:00Z',
});

const credential = credentialWith();

describe('replaceActionOf', () => {
  test('Given an expiring or an expired credential, when its action is chosen, then it is a filled Renew', () => {
    expect([
      replaceActionOf(credentialWith({ expiry: { state: 'expiring', daysLeft: 6 } })),
      replaceActionOf(credentialWith({ expiry: { state: 'expired', daysLeft: -2 } })),
    ]).toEqual([
      { label: 'summary.renew', variant: 'default' },
      { label: 'summary.renew', variant: 'default' },
    ]);
  });

  test('Given a valid credential the service refused, when its action is chosen, then it is a filled Replace', () => {
    expect(replaceActionOf(credentialWith({ status: 'error' }))).toEqual({
      label: 'summary.replace',
      variant: 'default',
    });
  });

  test('Given a valid credential that works, when its action is chosen, then it is an outline Replace', () => {
    expect(replaceActionOf(credential)).toEqual({ label: 'summary.replace', variant: 'outline' });
  });
});

describe('credentialDetails', () => {
  test('Given a tested credential with an expiry, when its details are read, then they say the day, the message and when it was tested', () => {
    expect(credentialDetails(credential, true, NOW)).toBe(
      'Expires on 31 Mar 2027 · Can read the pull requests of acme/acme-loan-checkout-web · tested 3 hours ago',
    );
  });

  test('Given an untested credential with no expiry, when its details are read, then they advise setting one, and nothing else', () => {
    expect(
      credentialDetails(
        credentialWith({ expiresAt: null, statusMessage: null, validatedAt: null }),
        true,
        NOW,
      ),
    ).toBe('No expiry date: set it to be warned before it expires.');
  });

  test('Given a credential whose expiry cannot be set — the harness’s API key —, when its details are read, then they never advise setting one', () => {
    expect(
      credentialDetails(
        credentialWith({ expiresAt: null, statusMessage: 'The API key works', validatedAt: null }),
        false,
        NOW,
      ),
    ).toBe('The API key works');
  });
});

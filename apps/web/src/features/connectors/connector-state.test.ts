import { describe, expect, test } from 'vitest';
import { connectorView } from '@/mocks/fixtures/workspace';
import { blockOf, connectorStateOf, stateValuesOf } from './connector-state';
import type { CredentialSummary } from '@tillerly/contracts/credentials/credentials.types';

// What a connector's row says of it: authorized in the harness, or a stored credential's first
// state that holds — none, expired, refused, expiring, accepted, not tested —, its words' values,
// and what a refused or expired credential blocks.

// A credential stored here, accepted unless told, its expiry as given.
const credentialOf = ({
  status = 'ok' as CredentialSummary['status'],
  expiry = { state: 'ok', daysLeft: 90 } as CredentialSummary['expiry'],
  expiresAt = '2027-01-31' as string | null,
  validatedAt = '2026-11-12T08:58:00Z' as string | null,
}: Partial<CredentialSummary> = {}): CredentialSummary => ({
  id: 'cred-1',
  label: 'Datadog token',
  username: null,
  hint: '••••c3e8',
  expiresAt,
  expiry,
  status,
  statusMessage: null,
  validatedAt,
  updatedAt: '2026-09-12T09:15:00Z',
});

const storedWith = (credential: CredentialSummary | null) =>
  connectorView({ authMode: 'credential', credential, usedBy: ['api', 'billing'] });

describe('connectorStateOf', () => {
  test('Given a connector authorized in the harness, when its state is read, then it is authorized, or a problem once a check failed', () => {
    expect(connectorStateOf(connectorView({ authMode: 'harness', status: 'ok' })).kind).toBe(
      'harness',
    );
    expect(connectorStateOf(connectorView({ authMode: 'harness', status: 'error' })).kind).toBe(
      'problem',
    );
  });

  test('Given a credential stored here, when its state is read, then the first that holds: none, expired, refused, expiring, accepted, not tested', () => {
    expect(connectorStateOf(storedWith(null))).toEqual({ kind: 'notConnected' });
    expect(
      connectorStateOf(
        storedWith(credentialOf({ status: 'error', expiry: { state: 'expired', daysLeft: 0 } })),
      ),
    ).toEqual({ kind: 'expired', day: '2027-01-31' });
    expect(connectorStateOf(storedWith(credentialOf({ status: 'error' })))).toEqual({
      kind: 'refused',
      day: '2026-11-12T08:58:00Z',
    });
    expect(
      connectorStateOf(storedWith(credentialOf({ expiry: { state: 'expiring', daysLeft: 12 } }))),
    ).toEqual({ kind: 'expiring', days: 12 });
    expect(connectorStateOf(storedWith(credentialOf())).kind).toBe('connected');
    expect(connectorStateOf(storedWith(credentialOf({ status: 'unknown' }))).kind).toBe(
      'notChecked',
    );
  });

  test('Given a state, when its words are read, then they have its day, its days left and the account', () => {
    expect(stateValuesOf({ kind: 'expiring', days: 12 }, 'Claude')).toMatchObject({
      account: 'Claude',
      count: 12,
      day: '',
    });
  });
});

describe('blockOf', () => {
  test('Given a credential refused or expired, when what it blocks is read, then it names when and the projects that use it; any other blocks nothing', () => {
    expect(blockOf(storedWith(credentialOf({ status: 'error' })))).toEqual({
      kind: 'refused',
      day: '2026-11-12T08:58:00Z',
      projects: ['api', 'billing'],
    });
    expect(blockOf(storedWith(credentialOf({ expiry: { state: 'expiring', daysLeft: 3 } })))).toBe(
      null,
    );
    expect(blockOf(storedWith(null))).toBeNull();
  });
});

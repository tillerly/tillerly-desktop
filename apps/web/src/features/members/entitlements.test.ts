import { describe, expect, test } from 'vitest';
import { localMeView, meView } from '@/mocks/fixtures/members';
import { ENTRY_NEEDS, heldBy, opensEntry, type EntitledEntry } from './entitlements';

// What each entitlement opens of the dashboard (D185): every entry of the phase 2 to a person
// holding `online`, none to the person of this machine holding `local` alone, and none while who is
// asking is not read.

const ENTRIES = Object.keys(ENTRY_NEEDS) as EntitledEntry[];

describe('the entries of the phase 2', () => {
  test('Given a person of a hosted service, holding `online`, then every entry of the phase 2 opens', () => {
    expect(ENTRIES.filter((entry) => !opensEntry(heldBy(meView()), entry))).toEqual([]);
  });

  test('Given the person of this machine, holding `local` alone, then none opens: the teams, the organization’s settings, Change password, Sign out, Work in, machines paired and revoked', () => {
    expect(ENTRIES.filter((entry) => opensEntry(heldBy(localMeView), entry))).toEqual([]);
    expect(ENTRIES).toEqual([
      'teams',
      'organizationSettings',
      'changePassword',
      'signOut',
      'workIn',
      'pairMachines',
    ]);
  });

  test('Given who is asking not read yet, then nothing opens', () => {
    expect(ENTRIES.filter((entry) => opensEntry(heldBy(undefined), entry))).toEqual([]);
  });
});

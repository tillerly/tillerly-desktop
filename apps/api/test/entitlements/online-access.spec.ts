import { describe, expect, test } from 'vitest';
import type { OnlineFacts, PhaseTwoFacts } from '../../src/entitlements/entitlements.interface';
import { OnlineAccessUtils } from '../../src/entitlements/utils/online-access.utils';

// Which requests are of the phase 2 (D185) — a route of it, a tenant's route in an organization;
// not a person's own tenant, not a user's own route — and who they answer: a user online on any
// API, a user without it refused ONLINE_ENTITLEMENT_REQUIRED, nobody signed in refused
// ONLINE_INSTANCE_REQUIRED on an API with a local secret, a super admin answered on any API; the
// user's kind read only of a user without online.
const access = new OnlineAccessUtils();

const codeOf = (facts: OnlineFacts): string | null => access.refusalOf(facts)?.code ?? null;

describe('OnlineAccessUtils, which requests are of the phase 2 (D185)', () => {
  test.each<[string, PhaseTwoFacts, boolean]>([
    [
      'a route of the phase 2, with no member',
      { onlineRoute: true, level: 'user', tenantKind: null },
      true,
    ],
    [
      "a route of the phase 2, in a person's own tenant",
      { onlineRoute: true, level: 'team', tenantKind: 'personal' },
      true,
    ],
    [
      'a route of the work, in an organization',
      { onlineRoute: false, level: 'team', tenantKind: 'organization' },
      true,
    ],
    [
      "an organization's settings, by a member of no team",
      { onlineRoute: false, level: 'member', tenantKind: 'organization' },
      true,
    ],
    [
      "a route of the work, in a person's own tenant",
      { onlineRoute: false, level: 'team', tenantKind: 'personal' },
      false,
    ],
    [
      "a person's own route — who they are —, a member of an organization",
      { onlineRoute: false, level: 'user', tenantKind: 'organization' },
      false,
    ],
    [
      'a route of the work, with no member',
      { onlineRoute: false, level: 'team', tenantKind: null },
      false,
    ],
  ])('Given %s, then it is of the phase 2: %s', (_case, facts, expected) => {
    expect(access.isOfThePhaseTwo(facts)).toBe(expected);
  });
});

describe('OnlineAccessUtils, who a request of the phase 2 answers (D185)', () => {
  test('Given a user who holds online, local or not, on any API, then it answers', () => {
    expect(
      codeOf({ caller: 'user', held: ['online'], local: false, superAdmin: false }),
    ).toBeNull();
    expect(
      codeOf({ caller: 'user', held: ['local', 'online'], local: true, superAdmin: false }),
    ).toBeNull();
  });

  test('Given a user who holds local only, or nothing, then ONLINE_ENTITLEMENT_REQUIRED, whatever the API', () => {
    expect(codeOf({ caller: 'user', held: ['local'], local: true, superAdmin: false })).toBe(
      'ONLINE_ENTITLEMENT_REQUIRED',
    );
    expect(codeOf({ caller: 'user', held: [], local: false, superAdmin: false })).toBe(
      'ONLINE_ENTITLEMENT_REQUIRED',
    );
  });

  test('Given nobody signed in yet, then a hosted API answers, and an API with a local secret refuses ONLINE_INSTANCE_REQUIRED', () => {
    expect(
      codeOf({ caller: 'beforeSignIn', held: [], local: false, superAdmin: false }),
    ).toBeNull();
    expect(codeOf({ caller: 'beforeSignIn', held: [], local: true, superAdmin: false })).toBe(
      'ONLINE_INSTANCE_REQUIRED',
    );
  });

  test('Given a super admin, who holds no entitlement, then the phase 2 answers them, on any API; a person without online is still refused', () => {
    expect(codeOf({ caller: 'user', held: [], local: false, superAdmin: true })).toBeNull();
    expect(codeOf({ caller: 'user', held: [], local: true, superAdmin: true })).toBeNull();
    expect(codeOf({ caller: 'user', held: ['local'], local: true, superAdmin: false })).toBe(
      'ONLINE_ENTITLEMENT_REQUIRED',
    );
  });

  test('Given who asks and what they hold, then the user’s kind is read only of a user without online: a member online sends no statement more', () => {
    expect(access.asksTheKind({ caller: 'user', held: [] })).toBe(true);
    expect(access.asksTheKind({ caller: 'user', held: ['local'] })).toBe(true);
    expect(access.asksTheKind({ caller: 'user', held: ['online'] })).toBe(false);
    expect(access.asksTheKind({ caller: 'beforeSignIn', held: [] })).toBe(false);
  });
});

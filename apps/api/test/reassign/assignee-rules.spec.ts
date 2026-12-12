import { describe, expect, test } from 'vitest';
import type { CurrentMember } from '../../src/members/members.interface';
import type { ReassignFacts, MoveFacts } from '../../src/reassign/reassign.interface';
import { reassignBodySchema } from '../../src/reassign/reassign.validators';
import { AssigneeRulesUtils } from '../../src/reassign/utils/assignee-rules.utils';
import type { MemberView } from '../../src/members/members.types';

// AssigneeRulesUtils (D59): who can take the work — a member of a team both the asker and its owner
// are in, any member of a team of its owner for an organization admin, never the owner —; the
// refusals in their order, before the transaction (`allowedRefusalOf` alone when the dialog opens)
// and on the work read again in it; a member id of no member never said back.

const rules = new AssigneeRulesUtils();

const member = (id: string, teams: MemberView['teams']): MemberView => ({
  id,
  name: id,
  email: `${id}@example.com`,
  role: 'member',
  deactivated: false,
  teams,
});

const payments = { id: 'team-payments', name: 'Payments', role: 'member' as const };
const checkout = { id: 'team-checkout', name: 'Checkout', role: 'member' as const };

// Marco owns the work, in Payments and Checkout; Lucia is in Payments, Sara in Checkout, Paolo in none.
const members = [
  member('marco', [payments, checkout]),
  member('lucia', [payments]),
  member('sara', [checkout]),
  member('paolo', []),
];

const viewer = (overrides: Partial<CurrentMember>): CurrentMember => ({
  userId: 'user-bea',
  memberId: 'bea',
  tenantId: 'organization-acme',
  tenantKind: 'organization',
  organizationRole: 'member',
  teams: [],
  ...overrides,
});

const facts = (overrides: Partial<ReassignFacts> = {}): ReassignFacts => ({
  title: 'Checkout fees',
  ownerId: 'marco',
  ownerName: 'Marco',
  assigneeId: 'lucia',
  assigneeName: 'Lucia',
  allowed: true,
  eligible: true,
  ...overrides,
});

describe('AssigneeRulesUtils', () => {
  test("Given an admin of Payments, when the owner's colleagues are listed, then only the members of a team both are in can take it, with that team", () => {
    const eligible = rules.eligibleOf({
      viewer: viewer({ teams: [{ teamId: 'team-payments', role: 'admin' }] }),
      ownerId: 'marco',
      members,
    });

    expect(
      eligible.map(({ member: { id }, teams }) => [id, teams.map((team) => team.name)]),
    ).toEqual([['lucia', ['Payments']]]);
  });

  test('Given an organization admin in no team, when they are listed, then any member of a team of the owner can take it, never the owner', () => {
    const eligible = rules.eligibleOf({
      viewer: viewer({ organizationRole: 'admin' }),
      ownerId: 'marco',
      members,
    });

    expect(eligible.map(({ member: { id } }) => id)).toEqual(['lucia', 'sara']);
  });

  test('Given a Reassign, when it is checked, then a viewer who may not is refused first, then the owner themselves, then a member who cannot take it', () => {
    expect(rules.refusalOf(facts())).toBeNull();
    expect(rules.refusalOf(facts({ allowed: false, eligible: false }))).toMatchObject({
      code: 'REASSIGN_NOT_ALLOWED',
    });
    expect(rules.refusalOf(facts({ assigneeId: 'marco', eligible: false }))).toMatchObject({
      code: 'ASSIGNEE_NOT_ELIGIBLE',
      message: 'Marco cannot take it: it is theirs already',
    });
    expect(
      rules.refusalOf(facts({ assigneeId: 'paolo', assigneeName: 'Paolo', eligible: false })),
    ).toMatchObject({
      code: 'ASSIGNEE_NOT_ELIGIBLE',
      message: "Paolo cannot take it: they are in no team you may reassign Marco's work through",
    });
  });

  test('Given its dialog opening, when who may reassign it is checked, then only a viewer who may not is refused', () => {
    expect(rules.allowedRefusalOf({ title: 'Refunds', allowed: true })).toBeNull();
    expect(rules.allowedRefusalOf({ title: 'Refunds', allowed: false })).toMatchObject({
      code: 'REASSIGN_NOT_ALLOWED',
    });
  });

  // The work of a Reassign, as the transaction reads it again: nothing running, no branch chosen at
  // Start and no repository missing unless the case says so.
  const moveOf = (
    change: { running?: boolean; missing?: string[]; chosenBranches?: string[] } = {},
  ): MoveFacts => ({
    title: 'Refunds',
    assigneeName: 'Lucia',
    running: change.running ?? false,
    missing: change.missing ?? [],
    chosenBranches: change.chosenBranches ?? [],
  });

  test('Given the work read again in the transaction, when it is checked, then a session running is refused first, then a ticket on a branch chosen at Start, then the repositories the new owner lacks', () => {
    expect(rules.moveRefusalOf(moveOf())).toBeNull();
    expect(
      rules.moveRefusalOf(
        moveOf({ running: true, chosenBranches: ['PAY-1-spike'], missing: ['acme/payments'] }),
      ),
    ).toMatchObject({ code: 'REASSIGN_WHILE_RUNNING' });
    expect(
      rules.moveRefusalOf(moveOf({ chosenBranches: ['PAY-1-spike'], missing: ['acme/payments'] })),
    ).toMatchObject({
      code: 'REASSIGN_ON_CHOSEN_BRANCH',
      message:
        '"Refunds" works on PAY-1-spike, a branch its owner chose at Start: it is not reassigned. The new owner cancels it and starts it again, choosing the branch themselves',
    });
    expect(rules.moveRefusalOf(moveOf({ missing: ['acme/payments'] }))).toMatchObject({
      code: 'REASSIGN_REPOSITORIES_MISSING',
      message:
        'Lucia has no project of acme/payments: they add it on Settings › Projects, then it can be reassigned to them',
    });
  });

  test('Given a member id of no member of the organization, when it is refused, then what was sent is not said back, and an id longer than one can be is refused by the body', () => {
    expect(
      rules.refusalOf(facts({ assigneeId: '<script>', assigneeName: null, eligible: false })),
    ).toMatchObject({
      code: 'ASSIGNEE_NOT_ELIGIBLE',
      message:
        "That member cannot take it: they are in no team you may reassign Marco's work through",
    });
    expect(reassignBodySchema.safeParse({ memberId: 'm'.repeat(65) }).success).toBe(false);
  });
});

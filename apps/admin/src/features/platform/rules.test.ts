import { describe, expect, test } from 'vitest';
import { ezraInvitation, hankInvitation } from '@/mocks/fixtures/invitations';
import { acmeRegistry } from '@/mocks/fixtures/platform';
import { newPlatformInvitationOf, parseOrganizationName, parsePlatformInvitation } from './form';
import { invitationMakerOf, mayMakePasswordLink } from './registry';

// What the control panel decides of an organization's people (D114): a password link only for a
// person still there; who made an invitation, the platform or a member; Invite's default role, an
// admin while none is still there; and the bodies of an invitation and of a name, read by the
// contract.
describe('What the control panel does with an organization’s people (D114)', () => {
  test('Given the people of an organization, when the panel offers a password link, then an admin and a member still there have one, never one deactivated', () => {
    expect(acmeRegistry.people.map(mayMakePasswordLink)).toEqual([true, true, false]);
  });

  test('Given an open invitation, when the panel tells who made it, then one with no inviter is the platform’s, one with an inviter a member’s', () => {
    expect(invitationMakerOf(hankInvitation)).toBe('platform');
    expect(invitationMakerOf(ezraInvitation)).toBe('member');
  });
});

describe('What the panel’s forms send, read by the contract first', () => {
  test('Given an organization with no admin still there, when Invite opens, then it invites an admin; with one, a member', () => {
    expect(newPlatformInvitationOf([]).organizationRole).toBe('admin');
    expect(newPlatformInvitationOf(acmeRegistry.people.slice(1)).organizationRole).toBe('admin');
    expect(newPlatformInvitationOf(acmeRegistry.people).organizationRole).toBe('member');
  });

  test('Given an invitation, when it is read by the contract, then the email is normalised and the role kept; a wrong email is the field refused', () => {
    expect(
      parsePlatformInvitation({ email: ' Hank@Acme.com ', organizationRole: 'admin' }),
    ).toEqual({ ok: true, body: { email: 'hank@acme.com', organizationRole: 'admin' } });
    expect(parsePlatformInvitation({ email: 'hank', organizationRole: 'admin' })).toEqual({
      ok: false,
      invalid: new Set(['email']),
    });
  });

  test('Given a new organization’s name, when it is read by the contract, then it is trimmed; an empty one is refused', () => {
    expect(parseOrganizationName('  Globex Logistics ')).toEqual({
      ok: true,
      body: { name: 'Globex Logistics' },
    });
    expect(parseOrganizationName('   ')).toEqual({ ok: false, invalid: new Set(['name']) });
  });
});

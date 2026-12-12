import { describe, expect, test } from 'vitest';
import { meView } from '@/mocks/fixtures/members';
import { developmentTeam, lendingTeam } from '@/mocks/fixtures/teams';
import { choosesTeam, newInvitationOf, NO_TEAM, parseInvitation } from './form';
import { ezraInvitation, hankInvitation } from '@/mocks/fixtures/invitations';
import { inviterOf } from './inviter';
import { offerSentenceOf, offerTitleOf } from './invitation-into';
import { isJoined, JOINED_STATE, joinPathOf, joinWayOf } from './join';
import { invitableRolesOf, invitableTeamsOf } from './roles';
import type { InvitationOfferView } from '@tillerly/contracts/invitations/invitations.types';

// The rules of the invitations, without a DOM: whom an invitation may bring in, by role (D42); its
// body with a team or none, a wrong email refused; the page that replaces a link once joined; who
// made one, a member or the platform (D114); what a link asks of the person (D115) — a password for
// an email with no account, a sign-in first for one with an account — and the sign-in told to come
// back to the link; the page's title and sentence.
const organizationAdmin = meView({ role: 'admin', teams: [] });
const teamAdmin = meView({
  role: 'member',
  teams: [{ id: 'team-dev', name: 'Development', role: 'admin' }],
});

describe('Whom an invitation may bring in (D42)', () => {
  test('Given an invitation, when its choices are offered, then a team admin invites members into their team only, and an organization admin anyone into any team or none', () => {
    const teams = [developmentTeam, lendingTeam];
    expect(invitableTeamsOf(teamAdmin, teams).map((team) => team.id)).toEqual(['team-dev']);
    expect(invitableTeamsOf(organizationAdmin, teams).map((team) => team.id)).toEqual([
      'team-dev',
      'team-lending',
    ]);
    expect(invitableRolesOf(teamAdmin)).toEqual(['member']);
    expect(invitableRolesOf(organizationAdmin)).toEqual(['admin', 'member']);
    expect(newInvitationOf(teamAdmin, teams)).toMatchObject({ teamId: 'team-dev' });
  });
});

describe('An invitation as the form sends it', () => {
  test('Given a team chosen, or none, when the form is read by the contract, then the team goes with its role, and no team sends neither; a wrong email is refused', () => {
    expect(choosesTeam({ teamId: NO_TEAM })).toBe(false);
    expect(
      parseInvitation({
        email: ' Ezra@Acme.com ',
        organizationRole: 'member',
        teamId: 'team-dev',
        teamRole: 'admin',
      }),
    ).toEqual({
      ok: true,
      body: {
        email: 'ezra@acme.com',
        organizationRole: 'member',
        teamId: 'team-dev',
        teamRole: 'admin',
      },
    });
    expect(
      parseInvitation({
        email: 'ezra@acme.com',
        organizationRole: 'admin',
        teamId: NO_TEAM,
        teamRole: 'member',
      }),
    ).toEqual({ ok: true, body: { email: 'ezra@acme.com', organizationRole: 'admin' } });
    expect(
      parseInvitation({
        email: 'ezra',
        organizationRole: 'member',
        teamId: NO_TEAM,
        teamRole: 'member',
      }),
    ).toEqual({ ok: false, invalid: new Set(['email']) });
  });
});

describe('The link of an invitation', () => {
  test('Given a link joined, when the page that replaces it is read, then it says so', () => {
    expect(isJoined(JOINED_STATE)).toBe(true);
    expect(isJoined(null)).toBe(false);
    expect(isJoined({ joined: 'yes' })).toBe(false);
  });
});

describe('Who made an invitation (D114)', () => {
  test("Given a member's invitation, when its row says who made it, then it is their name; the platform's, a super admin", () => {
    expect(inviterOf(ezraInvitation)).toBe('Ada');
    expect(inviterOf(hankInvitation)).toBe('A super admin');
  });
});

describe('What a link asks of the person (D115)', () => {
  const offer = (hasAccount: boolean): InvitationOfferView => ({
    organizationName: 'Acme',
    organizationRole: 'member',
    teamName: null,
    teamRole: null,
    email: 'ezra@acme.com',
    hasAccount,
  });

  test('Given an email with no account, when the link opens, then the person chooses a password, whoever is asking', () => {
    expect(joinWayOf(offer(false), 'signedOut')).toBe('choosePassword');
    expect(joinWayOf(offer(false), 'team')).toBe('choosePassword');
    expect(joinWayOf(offer(false), 'failed')).toBe('choosePassword');
  });

  test('Given an email with an account, when the link opens, then the person accepts once signed in, signs in first otherwise, and waits while who they are is read', () => {
    expect(joinWayOf(offer(true), 'none')).toBe('accept');
    expect(joinWayOf(offer(true), 'team')).toBe('accept');
    expect(joinWayOf(offer(true), 'signedOut')).toBe('signIn');
    expect(joinWayOf(offer(true), 'pending')).toBe('whoIsAsking');
  });

  test('Given an email with an account and who is asking unreadable, when the link opens, then that is said: a person maybe signed in is never sent to sign in', () => {
    expect(joinWayOf(offer(true), 'failed')).toBe('notRead');
  });

  test('Given an invitation read, when its page is titled and described, then it names the organization, the roles, the team when there is one, and the email', () => {
    expect(offerTitleOf(offer(true))).toBe('Join Acme');
    expect(offerSentenceOf(offer(true))).toBe('ezra@acme.com is invited as Member.');
    expect(offerSentenceOf({ ...offer(true), teamName: 'Payments', teamRole: 'admin' })).toBe(
      'ezra@acme.com is invited as Member, and into the team Payments as Admin.',
    );
  });

  test('Given an invitation not read yet, when its page is titled and described, then it says what any invitation is', () => {
    expect(offerTitleOf(undefined)).toBe('Join an organization');
    expect(offerSentenceOf(undefined)).toBe('You have been invited to join an organization.');
  });

  test('Given a token, when the sign-in is told where to come back, then it is the link itself', () => {
    expect(joinPathOf('tok-ezra')).toBe('/join#tok-ezra');
  });
});

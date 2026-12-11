import { describe, expect, test } from 'vitest';
import {
  ezraInvitation,
  hankInvitation,
  platformInvitationFor,
} from '@/mocks/fixtures/invitations';
import { intoOf } from './invitation-into';
import { INVITATION_DAYS } from './invitation-days';
import { inviterOf } from './inviter';

// An invitation as a registry lists it (D42, D114): into what, by whom, and how long its link works.

describe('intoOf', () => {
  test('Given an invitation into a team, then the team and the role in it; into the organization only, that and the role there', () => {
    expect(intoOf(ezraInvitation)).toBe('Development · Member');
    expect(intoOf(hankInvitation)).toBe('The organization · Admin');
  });
});

describe('inviterOf', () => {
  test('Given a member’s invitation, then the member; the platform’s, a super admin', () => {
    expect(inviterOf(ezraInvitation)).toBe('Ada');
    expect(inviterOf(platformInvitationFor('irene@globex.example'))).toBe('A super admin');
  });
});

describe('INVITATION_DAYS', () => {
  test('Given the API’s life of an invitation, then a whole number of days', () => {
    expect(INVITATION_DAYS).toBe(7);
  });
});

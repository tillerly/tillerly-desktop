import type { CurrentMember, MemberAccount } from '../members/members.interface';

// A password link written: whose, by its token's hash, from when, until when.
export interface NewPasswordLink {
  userId: string;
  tokenHash: string;
  at: Date;
  expiresAt: Date;
}

// A password link still open: its row and its person.
export interface OpenPasswordLink {
  id: string;
  userId: string;
  email: string;
}

// What a super admin's password link for a person of an organization is checked against.
export interface PlatformPasswordLinkFacts {
  member: MemberAccount;
}

// What an organization admin's password link is checked against.
export interface MemberPasswordLinkFacts {
  admin: CurrentMember;
  member: MemberAccount;
}

import type { Prisma } from '../../generated/prisma/client';
import type {
  currentMemberSelect,
  inviteeSelect,
  meSelect,
  memberAccountSelect,
  memberUserSelect,
  memberViewSelect,
  ownerSelect,
  ownerViewSelect,
} from '../member.mapper';

export type CurrentMemberRow = Prisma.MemberGetPayload<{
  select: typeof currentMemberSelect;
}>;

export type OwnerViewRow = Prisma.MemberGetPayload<{
  select: typeof ownerViewSelect;
}>;

export type OwnerRow = Prisma.MemberGetPayload<{ select: typeof ownerSelect }>;

export type MemberUserRow = Prisma.MemberGetPayload<{ select: typeof memberUserSelect }>;

export type InviteeRow = Prisma.MemberGetPayload<{ select: typeof inviteeSelect }>;

export type MemberViewRow = Prisma.MemberGetPayload<{
  select: typeof memberViewSelect;
}>;

export type MemberAccountRow = Prisma.MemberGetPayload<{
  select: typeof memberAccountSelect;
}>;

export type MeRow = Prisma.UserGetPayload<{ select: typeof meSelect }>;

// One group of the members counted by organization and role.
export type RoleCountRow = Pick<Prisma.MemberGroupByOutputType, 'tenantId' | 'role'> & {
  _count: { _all: number };
};

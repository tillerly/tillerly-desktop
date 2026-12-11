import type { Prisma } from '../../generated/prisma/client';
import type {
  invitationOfferSelect,
  invitationRecordSelect,
  invitationSealedSelect,
  invitationViewSelect,
} from '../invitation.mapper';

export type InvitationViewRow = Prisma.InvitationGetPayload<{
  select: typeof invitationViewSelect;
}>;

export type InvitationSealedRow = Prisma.InvitationGetPayload<{
  select: typeof invitationSealedSelect;
}>;

export type InvitationRecordRow = Prisma.InvitationGetPayload<{
  select: typeof invitationRecordSelect;
}>;

export type InvitationOfferRow = Prisma.InvitationGetPayload<{
  select: typeof invitationOfferSelect;
}>;

// One group of the open invitations counted by organization.
export type InvitationCountRow = Pick<Prisma.InvitationGroupByOutputType, 'organizationId'> & {
  _count: { _all: number };
};

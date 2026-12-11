import type { z } from 'zod';
import type {
  acceptInvitationBodySchema,
  createInvitationBodySchema,
  joinInvitationBodySchema,
  lookupInvitationBodySchema,
  invitationViewSchema,
  createdInvitationViewSchema,
  invitationLinkViewSchema,
  acceptedInvitationViewSchema,
  invitationOfferViewSchema,
} from './invitations.validators';

export type CreateInvitationBody = z.infer<typeof createInvitationBodySchema>;
export type AcceptInvitationBody = z.infer<typeof acceptInvitationBodySchema>;
export type LookupInvitationBody = z.infer<typeof lookupInvitationBodySchema>;
export type JoinInvitationBody = z.infer<typeof joinInvitationBodySchema>;

export type InvitationView = z.infer<typeof invitationViewSchema>;

export type CreatedInvitationView = z.infer<typeof createdInvitationViewSchema>;

export type InvitationLinkView = z.infer<typeof invitationLinkViewSchema>;

export type AcceptedInvitationView = z.infer<typeof acceptedInvitationViewSchema>;

export type InvitationOfferView = z.infer<typeof invitationOfferViewSchema>;

import type {
  CreateInvitationBody,
  JoinInvitationBody,
  AcceptedInvitationView,
  CreatedInvitationView,
  InvitationLinkView,
  InvitationOfferView,
  InvitationView,
} from '@tillerly/contracts/invitations/invitations.types';
import { http } from '@/lib/http/client';

// One function per endpoint of the invitations, typed by the API's contract: the open ones, one
// made, its link, its revocation, and what a link does — read by its token, accepted, joined by a
// person with no account.
export const listInvitations = () => http.get<InvitationView[]>('/invitations');

export const createInvitation = (body: CreateInvitationBody) =>
  http.post<CreatedInvitationView>('/invitations', body);

export const invitationLink = (id: string) =>
  http.get<InvitationLinkView>(`/invitations/${id}/link`);

export const revokeInvitation = (id: string) => http.delete<void>(`/invitations/${id}`);

export const acceptInvitation = (token: string) =>
  http.post<AcceptedInvitationView>('/invitations/accept', { token });

// Read by its token before the person signs in (D115): a POST, so the token is in a body, never a URL.
export const lookupInvitation = (token: string) =>
  http.post<InvitationOfferView>('/invitations/lookup', { token });

// A person with no account joins, and is signed in: the sign-in's cookie, never its token, comes back.
export const joinInvitation = (body: JoinInvitationBody) =>
  http.post<AcceptedInvitationView>('/invitations/join', body);

import type { CreateInvitationBody } from '@tillerly/contracts/invitations/invitations.types';
import { useMutation, useQuery } from '@tanstack/react-query';
import { peopleWrites } from '@/features/members';
import { copyText } from '@tillerly/ui/lib/clipboard/clipboard';
import { SLOW_MS } from '@/lib/query/cadences';
import { useChangeOfPerson } from '@/lib/query/use-change-of-person';
import { useWrite } from '@/lib/query/use-write';
import {
  acceptInvitation,
  createInvitation,
  invitationLink,
  joinInvitation,
  listInvitations,
  lookupInvitation,
  revokeInvitation,
} from './api';
import type { InvitationMade } from './form';
import { invitationsKeys } from './keys';

// The reads and writes of the invitations: the open ones, one made with its link copied, revoked or
// its link copied again (D43), what a link offers, and joining, which changes who is asking.
//
// The invitations change when an admin makes or revokes one, from this or another dashboard.
export const useInvitations = () =>
  useQuery({
    queryKey: invitationsKeys.invitations,
    queryFn: listInvitations,
    refetchInterval: SLOW_MS,
  });

// A new invitation, its link copied at once: handed to the clipboard as a promise within the
// submit, as Safari keeps the gesture. A clipboard that refuses it leaves the invitation made, its
// link to copy from its row.
const inviteAndCopy = async (body: CreateInvitationBody): Promise<InvitationMade> => {
  const created = createInvitation(body);
  const copied = copyText(created.then(({ url }) => url)).then(
    () => true,
    () => false,
  );
  return { created: await created, copied: await copied };
};

export const useInviteAndCopy = () => useWrite(inviteAndCopy, peopleWrites());

export const useRevokeInvitation = () => useWrite(revokeInvitation, peopleWrites());

// Joining makes the person a member: every read was of a person of no organization (who they are
// among them, read before the page asked anything), so none is kept — the page waits for who they
// are now rather than name no organization — and the dashboard opens to them.
export const useAcceptInvitation = () => useChangeOfPerson(acceptInvitation);

// An invitation's link, read when it is copied (D43): it is never kept on the page. It is handed to
// the clipboard as it is read, within the click.
export const useCopyInvitationLink = () =>
  useMutation({
    mutationFn: (id: string) => copyText(invitationLink(id).then(({ url }) => url)),
  });

// What a link's invitation offers (D115): read once, when the link opens — it changes only when the
// invitation is used, and then the page moves on.
export const useInvitationOffer = (token: string) =>
  useQuery({
    queryKey: invitationsKeys.offer(token),
    queryFn: () => lookupInvitation(token),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

// Joining with a password makes a new person and signs them in: no read is kept of whoever this
// browser was before.
export const useJoinInvitation = () => useChangeOfPerson(joinInvitation);

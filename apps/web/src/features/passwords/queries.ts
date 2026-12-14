import { useMutation, useQuery } from '@tanstack/react-query';
import { useChangeOfPerson } from '@/lib/query/use-change-of-person';
import { changePassword, lookupPasswordLink, memberPasswordLink, usePasswordLink } from './api';
import { passwordLinksKeys } from '@/lib/query/keys/passwords';

// The passwords' reads and writes (D115): whose a password link is, a password set from it, Change
// password, and a link made for a member.
//
// Whose a link is: read once, when it opens — it changes only when it is used, and then the page
// moves on.
export const usePasswordLinkOffer = (token: string) =>
  useQuery({
    queryKey: passwordLinksKeys.offer(token),
    queryFn: () => lookupPasswordLink(token),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

// Setting a password from a link signs the person in: no read is kept of whoever this browser was.
export const useSetPasswordFromLink = () => useChangeOfPerson(usePasswordLink);

// A change of one's own password changes no read: the person stays who they are, here signed in.
export const useChangePassword = () => useMutation({ mutationFn: changePassword });

// A member's link, made when it is asked and shown once: nothing read on a page changes.
export const useMakePasswordLink = () => useMutation({ mutationFn: memberPasswordLink });

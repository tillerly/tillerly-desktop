import type {
  UsePasswordLinkBody,
  PasswordLinkOfferView,
  PasswordLinkView,
} from '@tillerly/contracts/password-links/password-links.types';
import type { ChangePasswordBody } from '@tillerly/contracts/sign-ins/sign-ins.types';
import { http } from '@/lib/http/client';

// The passwords, through the API: a password link read and used, the signed-in person's change of
// their own, and a password link made for a member.
//
// Read by its token before the person signs in: a POST, so the token is in a body, never a URL.
export const lookupPasswordLink = (token: string) =>
  http.post<PasswordLinkOfferView>('/password-links/lookup', { token });

// The password set and the person signed in: the sign-in's token comes in its cookie only.
export const usePasswordLink = (body: UsePasswordLinkBody) =>
  http.post<void>('/password-links/use', body);

export const changePassword = (body: ChangePasswordBody) => http.post<void>('/me/password', body);

export const memberPasswordLink = (memberId: string) =>
  http.post<PasswordLinkView>(`/members/${memberId}/password-link`, {});

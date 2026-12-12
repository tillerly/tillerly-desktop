import { PASSWORD_RESETS_PATH } from '@tillerly/contracts/password-resets/password-resets.constants';
import type {
  PasswordResetBody,
  UsePasswordResetBody,
} from '@tillerly/contracts/password-resets/password-resets.types';
import { http } from '@/lib/http/client';

const PASSWORD_RESETS = `/${PASSWORD_RESETS_PATH}`;

// A forgotten password, through the API: a reset asked for an email, then its code and the new
// password.
//
// A reset asked: 202 at once, whether the email has an account or not. Asked again, a new code to
// the same email.
export const askPasswordReset = (body: PasswordResetBody) => http.post<void>(PASSWORD_RESETS, body);

// Its code and the new password: every sign-in of the person ended, and one begun.
export const setPasswordByReset = (body: UsePasswordResetBody) =>
  http.post<void>(`${PASSWORD_RESETS}/use`, body);

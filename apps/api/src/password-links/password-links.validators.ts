import { z } from 'zod';
import { passwordSchema } from '../users/users.validators';

const passwordLinkTokenSchema = z.string().min(1).max(200);

// The token of a password link: to read whose it is, before the person chooses their password.
export const lookupPasswordLinkBodySchema = z.object({ token: passwordLinkTokenSchema });

// A password link used: its token and the password the person chooses.
export const usePasswordLinkBodySchema = z.object({
  token: passwordLinkTokenSchema,
  password: passwordSchema,
});

// Whose an open password link is, read by its token before the person chooses their password.
export const passwordLinkOfferViewSchema = z.object({
  email: z.string(),
});

// A password link made: the page that sets the password, its token after the #. Shown once: only
// its hash is kept.
export const passwordLinkViewSchema = z.object({
  url: z.string(),
});

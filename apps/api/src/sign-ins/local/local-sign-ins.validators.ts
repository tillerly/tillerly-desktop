import { z } from 'zod';

// The sign-in with no password on a person's machine (D185): the local secret, as the
// application's main process read it from the keychain. In the body, as a password is,
// never in a URL.
export const localSignInBodySchema = z.object({
  secret: z.string().min(1).max(1024),
});

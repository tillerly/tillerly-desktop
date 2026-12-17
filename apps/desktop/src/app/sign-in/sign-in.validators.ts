import { z } from 'zod';

// The file the desktop sign-in's token is kept in (<dataDir>/runner/sign-in.json, D180): its ciphertext
// alone, which only this user's keychain decrypts, and the control plane that issued it. Never the token
// in clear.
export const signInFileSchema = z.object({
  ciphertext: z.base64().min(1),
  controlPlane: z.string().min(1),
});

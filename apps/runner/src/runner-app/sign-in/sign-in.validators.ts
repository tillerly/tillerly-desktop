import { z } from 'zod';

// The file the desktop sign-in's token is kept in (<dataDir>/runner/sign-in.json, D180): its ciphertext
// alone, which only this user's keychain decrypts. Never the token in clear.
export const signInFileSchema = z.object({
  ciphertext: z.base64().min(1),
});

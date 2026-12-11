import { z } from 'zod';
import { LOOPBACK_API_URL } from './local-api.constants';

// This machine's API's URL as the application takes it: the loopback's, over http, on a
// port — nothing else, since the local secret is sent there.
export const localApiUrlSchema = z.string().regex(LOOPBACK_API_URL);

// The end-to-end tests' keychain file (TILLERLY_TEST_KEYCHAIN): each item's secret by its
// account, as the API's own FileKeychain writes it.
export const testKeychainFileSchema = z.record(z.string(), z.string());

// The local sign-in's body (D185): the local secret, as a password is sent.
export const localSignInBodySchema = z.object({ secret: z.string().min(1) });

// What a refusal of the local sign-in says (the API's `{ code, message }`): its code, read for the first
// line the window shows — never its message, nor anything else of the body.
export const signInRefusalSchema = z.object({ code: z.string().max(64) });

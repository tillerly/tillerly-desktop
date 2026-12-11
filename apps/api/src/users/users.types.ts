import type { z } from 'zod';
import type { storedPasswordSchema, userProfileSchema } from './users.validators';

// A password's hash, read: its parameters, its salt and its key, in base64url.
export type StoredPassword = z.infer<typeof storedPasswordSchema>;

// What kind of user a person is (D116): one of an organization, or a super admin — whose sign-in is
// shorter and whose wrong passwords count stricter.
export type UserKind = 'person' | 'super_admin';

export type UserProfile = z.infer<typeof userProfileSchema>;

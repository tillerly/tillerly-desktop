import { z } from 'zod';
import {
  PASSWORD_HASHING,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  USER_NAME_MAX_LENGTH,
} from './users.constants';

// An email as the users and the invitations store and compare it: trimmed and in lower case, so that
// one person is one row whatever they typed (the CHECKs users_email_normalized and
// invitations_email_normalized refuse any other). Read as a browser's email field reads one (HTML5),
// which a domain without a dot passes: developer@localhost, the development seed's.
export const userEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email({ pattern: z.regexes.html5Email }));

// A password a person chooses (D115): kept as it is typed — spaces included —, 12 to 128 characters.
export const passwordSchema = z.string().min(PASSWORD_MIN_LENGTH).max(PASSWORD_MAX_LENGTH);

// A password as a sign-in sends it: any one the bounds of a chosen one could have made, so that an
// old rule never locks a person out; the bound keeps the hash cheap.
export const signInPasswordSchema = z.string().min(1).max(PASSWORD_MAX_LENGTH);

// A person's name, as they give it when they join.
export const userNameSchema = z.string().trim().min(1).max(USER_NAME_MAX_LENGTH);

const hashParameterSchema = z
  .string()
  .regex(/^[1-9][0-9]{0,9}$/, 'a whole number above 0')
  .transform(Number);

// A password's hash as users.password_hash keeps it (PasswordUtils): the algorithm, its cost, block
// size and parallelism, the salt and the key, joined by `$`, the bytes in base64url.
export const storedPasswordSchema = z
  .string()
  .transform((value) => value.split('$'))
  .pipe(
    z.tuple([
      z.literal(PASSWORD_HASHING.algorithm),
      hashParameterSchema,
      hashParameterSchema,
      hashParameterSchema,
      z.base64url().min(1),
      z.base64url().min(1),
    ]),
  )
  .transform(([, cost, blockSize, parallelization, salt, key]) => ({
    cost,
    blockSize,
    parallelization,
    salt,
    key,
  }));

// Who a user is, as the dashboard shows them.
export const userProfileSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
});

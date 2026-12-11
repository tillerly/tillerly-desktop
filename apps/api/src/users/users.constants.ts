import type { UserKind } from './users.types';

// The subject of a user the development seed creates: no identity provider gave it.
export const DEVELOPMENT_SUBJECT_PREFIX = 'dev:';

// A password's length (D115): 12 characters at least, and a bound that keeps its hash cheap. No rule of
// composition, as NIST advises.
export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;

// A name, as a person gives it when they join.
export const USER_NAME_MAX_LENGTH = 100;

// Node's scrypt, as a password is kept (PasswordUtils): its cost (N), block size (r) and parallelism
// (p), the bytes of its salt and of its hash, and the memory it may take (128 × N × r is 32 MiB,
// Node's default bound exactly, so it is raised). The parameters are stored with each hash: raising
// them later leaves the old hashes readable.
export const PASSWORD_HASHING = {
  algorithm: 'scrypt',
  cost: 32_768,
  blockSize: 8,
  parallelization: 1,
  saltBytes: 16,
  keyBytes: 64,
  maxMemory: 64 * 1024 * 1024,
} as const;

// The hash of a random password nobody kept, checked when an email has no user or no password yet, so
// that a sign-in takes as long whether the email is a user's or not.
// The gate every scrypt of a password passes (PasswordUtils, D122): at most as many at once as the
// machine has CPUs, so that sign-ins arriving together neither starve the rest nor each other.
export const PASSWORD_HASHES = Symbol('PASSWORD_HASHES');

export const NOBODYS_PASSWORD_HASH =
  'scrypt$32768$8$1$hQ5pXb_vNC4wGPwMqBNJZg$sUbIRCPuIVvx_WcXMYYJ_wUYH-indrOpD4dYUpuExR2vWR2zUr4BbhXgybhYyDu02HQT4TWpQUsDXzwExyKOEg';

// The platform role of each kind of user (D35): a person of an organization has none.
export const USER_KIND_ROLE = { person: null, super_admin: 'super_admin' } as const;

// The kinds of user by name, so that a reader states the one it asks of without a literal (D116).
export const USER_KIND = {
  person: 'person',
  super_admin: 'super_admin',
} as const satisfies Record<UserKind, UserKind>;

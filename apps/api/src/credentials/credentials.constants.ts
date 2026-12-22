import type { CredentialOwnerName } from './credentials.interface';

// The owner a credential is not of: its connector's, or its harness's, columns read empty.
export const NO_OWNER: CredentialOwnerName = { id: null, name: null };

// The longest secret a credential holds — a token, an API key, an application key —: far above any
// vendor's, far below the 16 KB of headers Node reads, which a longer one, sent as a header, passes
// (a vendor answered 431 to 200,000 characters).
export const CREDENTIAL_SECRET_MAX_CHARS = 4096;

// The longest account email a Basic credential holds, beside its token.
export const CREDENTIAL_USERNAME_MAX_CHARS = 200;

// Atlassian and Bitbucket API tokens expire (one year at most): warn two weeks before.
export const EXPIRING_WITHIN_DAYS = 14;

// A credential never tested: what saving one writes, and what one tried before it is stored reads
// (D223).
export const UNTESTED = { status: 'unknown', statusMessage: null, validatedAt: null } as const;

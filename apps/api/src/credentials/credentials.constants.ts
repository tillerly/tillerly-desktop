// Atlassian and Bitbucket API tokens expire (one year at most): warn two weeks before.
export const EXPIRING_WITHIN_DAYS = 14;

// A credential never tested: what saving one writes, and what one tried before it is stored reads
// (D223).
export const UNTESTED = { status: 'unknown', statusMessage: null, validatedAt: null } as const;

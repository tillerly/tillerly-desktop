import type { FAILURE_KINDS } from './rate-limit.constants';

// The kind of token a failure is of: each kind counts on its own, so that the run tokens a restart of
// the API forgets never refuse the Runner's own token at the same address.
export type FailureKind = (typeof FAILURE_KINDS)[keyof typeof FAILURE_KINDS];

// How strictly the wrong passwords of a key are counted: every key by TILLERLY_RATE_LIMIT_AUTH_*,
// a super admin's email by STRICT_FAILURE_LIMITS.
export type FailureStrictness = 'standard' | 'strict';

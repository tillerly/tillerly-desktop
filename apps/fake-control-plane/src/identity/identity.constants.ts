import { SECOND_MS } from '@tillerly/contracts/common/common.constants';
import { RUNNER_REFUSALS } from '@tillerly/runner/protocol/runners/runners.constants';
import type { RunnerTokenRule } from './identity.interface';
import {
  SIGN_IN_COOKIE_NAMES,
  SIGN_IN_LIVES,
} from '@tillerly/contracts/sign-ins/sign-ins.constants';

// The sign-in's cookie, as the API names it on http://localhost (D115): the fake answers plain
// HTTP only, so never the __Host- name.
export const SIGN_IN_COOKIE = SIGN_IN_COOKIE_NAMES.plain;

// How long the cookie says it lasts: a browser's sign-in of a person at most (SIGN_IN_LIVES). The fake
// ends none.
export const SIGN_IN_COOKIE_MAX_AGE_S =
  SIGN_IN_LIVES.filter((life) => life.kind === 'browser' && life.user === 'person').reduce(
    (longest, life) => Math.max(longest, life.maxMs),
    0,
  ) / SECOND_MS;

// A bearer in an Authorization header, its token in the first group (BEARER_HEADER of the API).
export const BEARER = /^Bearer\s+(\S+)$/i;

// The bytes of a token the fake issues — a sign-in's, a Runner's, a pairing's secret —, in base64url:
// as the API's (SECRET_BYTES).
export const TOKEN_BYTES = 32;

// The refusal of a request with a cookie and a bearer both: one identity per request, as the
// API's local access policy refuses it (apps/api/src/common/local-access.ts, which no contract exports).
export const TWO_IDENTITIES = {
  code: 'ONE_IDENTITY_PER_REQUEST',
  message: "A request carries the sign-in's cookie or a bearer, never both.",
} as const;

// A change of password whose current one is wrong (CurrentPasswordWrong of the API).
export const CURRENT_PASSWORD_WRONG = {
  code: 'CURRENT_PASSWORD_WRONG',
  message: 'Your current password is wrong.',
} as const;

// A Runner's bearer, admitted by the first rule that does not hold (RunnerConnectionService reads
// both refusals: a revoked Runner forgets its token and asks to be paired again).
export const RUNNER_NOT_PAIRED_RULE: RunnerTokenRule = {
  holds: (facts) => facts.paired,
  code: RUNNER_REFUSALS.notPaired,
  message: 'No Runner is paired with this token',
};
export const RUNNER_TOKEN_RULES: readonly RunnerTokenRule[] = [
  {
    holds: (facts) => !facts.revoked,
    code: RUNNER_REFUSALS.revoked,
    message: 'This Runner was revoked: pair it again from Settings › Runner',
  },
  RUNNER_NOT_PAIRED_RULE,
];

export const SIGN_IN_REFUSED = {
  code: 'SIGN_IN_REFUSED',
  message: 'Email or password is wrong.',
} as const;

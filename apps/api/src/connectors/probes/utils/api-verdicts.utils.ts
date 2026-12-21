import { Injectable } from '@nestjs/common';
import type { ApiCheckResult, ApiVerdict, ApiVerdictRule } from '../probes.interface';

// What separates the messages of a connector's checks, in the order they ran.
const MESSAGES_SEPARATOR = '; ';

// The messages of the checks given, each said once — a connector that fills several roles runs a
// check per role, and one refusal answers them all in the same words —, in the order they ran.
const sentenceOf = (results: readonly ApiCheckResult[]): string =>
  Array.from(new Set(results.map((result) => result.message))).join(MESSAGES_SEPARATOR);

// The outcome of an API connector's checks, the first row that applies: one refused the credential,
// which is recorded refused until a test passes, and is said by the checks that refused it alone — a
// check that passed, or failed for another reason, is no part of a refusal; one failed otherwise — not
// reachable, a 5xx, a permission missing on one repository —, which says nothing about the credential,
// so nothing is recorded. When none applies, every check passed (PASSED).
const VERDICTS: readonly ApiVerdictRule[] = [
  {
    applies: (results) => results.some((result) => result.refused),
    verdict: (results) => ({
      outcome: { status: 'error', message: sentenceOf(results.filter((result) => result.refused)) },
      validations: ['error'],
    }),
  },
  {
    applies: (results) => results.some((result) => !result.ok),
    verdict: (results) => ({
      outcome: { status: 'error', message: sentenceOf(results) },
      validations: [],
    }),
  },
];

const PASSED: Pick<ApiVerdictRule, 'verdict'> = {
  verdict: (results) => ({
    outcome: { status: 'ok', message: sentenceOf(results) },
    validations: ['ok'],
  }),
};

// `ApiVerdictsUtils`: the outcome of an API connector's checks, from a table — a credential
// refused, a check failed for any other reason, or every check passed — and what it records on the
// credential.
@Injectable()
export class ApiVerdictsUtils {
  of(results: readonly ApiCheckResult[]): ApiVerdict {
    return (VERDICTS.find((rule) => rule.applies(results)) ?? PASSED).verdict(results);
  }
}

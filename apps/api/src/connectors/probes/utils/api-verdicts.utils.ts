import { Injectable } from '@nestjs/common';
import type { ApiCheckResult, ApiVerdict, ApiVerdictRule } from '../probes.interface';

// What separates the messages of a connector's checks, in the order they ran.
const MESSAGES_SEPARATOR = '; ';

// The outcome of an API connector's checks, every message said once — a connector that fills several
// roles runs a check per role, and one refusal answers them all in the same words —, the first row
// that applies: one
// refused the credential, which is recorded refused until a test passes; one failed otherwise — not
// reachable, a 5xx, a permission missing on one repository —, which says nothing about the credential,
// so nothing is recorded. When none applies, every check passed (PASSED).
const VERDICTS: readonly ApiVerdictRule[] = [
  {
    applies: (results) => results.some((result) => result.refused),
    verdict: (message) => ({ outcome: { status: 'error', message }, validations: ['error'] }),
  },
  {
    applies: (results) => results.some((result) => !result.ok),
    verdict: (message) => ({ outcome: { status: 'error', message }, validations: [] }),
  },
];

const PASSED: Pick<ApiVerdictRule, 'verdict'> = {
  verdict: (message) => ({ outcome: { status: 'ok', message }, validations: ['ok'] }),
};

// `ApiVerdictsUtils`: the outcome of an API connector's checks, from a table — a credential
// refused, a check failed for any other reason, or every check passed — and what it records on the
// credential.
@Injectable()
export class ApiVerdictsUtils {
  of(results: readonly ApiCheckResult[]): ApiVerdict {
    const message = Array.from(new Set(results.map((result) => result.message))).join(
      MESSAGES_SEPARATOR,
    );
    return (VERDICTS.find((rule) => rule.applies(results)) ?? PASSED).verdict(message);
  }
}

import { describe, expect, test } from 'vitest';
import type { ApiCheckResult } from '../../src/connectors/probes/probes.interface';
import { ApiVerdictsUtils } from '../../src/connectors/probes/utils/api-verdicts.utils';

// Proves `ApiVerdictsUtils.of`: a credential refused by a check records it refused, said by the checks
// that refused it alone; a check failed otherwise records nothing, every check passed records it ok —
// and each sentence of the checks is said once, in the order they ran, however many roles' checks said
// it.
const verdicts = new ApiVerdictsUtils();

const REFUSED = 'GitHub refused the token (401): it is wrong, expired or revoked';

const result = (ok: boolean, refused: boolean, message: string): ApiCheckResult => ({
  ok,
  refused,
  message,
});

describe('ApiVerdictsUtils.of', () => {
  test('Given the checks of four roles, two refused in the same words, one passed and one failed otherwise, when judged, then the refusal is recorded and said once, by the checks that refused alone', () => {
    expect(
      verdicts.of([
        result(true, false, 'Can read GitHub’s issues as A developer'),
        result(false, true, REFUSED),
        result(false, true, REFUSED),
        result(false, false, 'No enabled project on GitHub to read the workflow runs of yet'),
      ]),
    ).toEqual({
      outcome: { status: 'error', message: REFUSED },
      validations: ['error'],
    });
  });

  test('Given a check failed for another reason than the credential, when judged, then it is a problem and nothing is recorded on the credential', () => {
    expect(
      verdicts.of([result(true, false, 'Can read'), result(false, false, 'Not reached')]),
    ).toEqual({ outcome: { status: 'error', message: 'Can read; Not reached' }, validations: [] });
  });

  test('Given every check passed, when judged, then it is ok and recorded so', () => {
    expect(verdicts.of([result(true, false, 'Can read'), result(true, false, 'Can list')])).toEqual(
      {
        outcome: { status: 'ok', message: 'Can read; Can list' },
        validations: ['ok'],
      },
    );
  });
});

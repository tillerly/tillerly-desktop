import { describe, expect, test } from 'vitest';
import { ErrorSignatureMapper } from '../../src/error-signatures/error-signature.mapper';
import { errorSignatureSchema } from '../../src/error-signatures/error-signatures.validators';
import { SignatureClaimUtils } from '../../src/error-signatures/utils/signature-claim.utils';

// An error's signature as the claims key it (D107), without a database: an issue keyed by its id, a
// frame by its type, file and function, the file a path of the repository however it is written;
// the parts trimmed and a line number refused by the tool's schema; what a claim answers its triage
// — claimed while the run holds it with no bug, else the bug that tracks it or none —; and a
// claim's row mapped to who holds it and its bug, nothing else.

const claims = new SignatureClaimUtils();

describe("SignatureClaimUtils.keyOf: an error's signature as the claims key it (D107)", () => {
  test('Given an issue of the error tracker, when it is keyed, then its key is its id', () => {
    expect(claims.keyOf({ issueId: 'a1b2c3' })).toBe('issue:a1b2c3');
  });

  test('Given a frame, when it is keyed, then its key is the type, the file and the function, with no line', () => {
    expect(
      claims.keyOf({
        errorType: 'TimeoutError',
        file: 'src/payments/client.ts',
        function: 'charge',
      }),
    ).toBe('frame:TimeoutError|src/payments/client.ts|charge');
  });

  test.each(['./src/payments/client.ts', '/src/payments/client.ts', 'src\\payments\\client.ts'])(
    'Given the frame written with its file as %s, when it is keyed, then it is the key of src/payments/client.ts',
    (file) => {
      expect(claims.keyOf({ errorType: 'TimeoutError', file, function: 'charge' })).toBe(
        'frame:TimeoutError|src/payments/client.ts|charge',
      );
    },
  );

  test('Given a signature with blanks around its parts, when the tool parses it, then it is the key of the trimmed one', () => {
    const parsed = errorSignatureSchema.parse({
      errorType: ' TimeoutError ',
      file: 'src/payments/client.ts\n',
      function: ' charge',
    });
    expect(claims.keyOf(parsed)).toBe('frame:TimeoutError|src/payments/client.ts|charge');
  });

  test('Given a signature with a line number, when the tool parses it, then it is refused: a line moves with every deploy', () => {
    expect(
      errorSignatureSchema.safeParse({
        errorType: 'TimeoutError',
        file: 'src/payments/client.ts',
        function: 'charge',
        line: 42,
      }).success,
    ).toBe(false);
  });
});

describe('SignatureClaimUtils.outcomeOf: what a claim answers its triage', () => {
  test.each([
    ['the run holds it and has filed nothing', { runId: 'run-1', ticketKey: null }, true, null],
    ['the run filed its bug', { runId: 'run-1', ticketKey: 'ACME-1' }, false, 'ACME-1'],
    ["another run's, with no bug yet", { runId: 'run-2', ticketKey: null }, false, null],
    ["another run's bug", { runId: 'run-2', ticketKey: 'ACME-2' }, false, 'ACME-2'],
  ] as const)(
    'Given the claim as it stands after the write: %s, when run-1 reads it, then claimed is %s with the bug %s',
    (_case, claim, claimed, ticketKey) => {
      expect(claims.outcomeOf(claim, 'run-1')).toStrictEqual({ claimed, ticketKey });
    },
  );
});

describe('ErrorSignatureMapper.toRecord: a claim as the tools read it back', () => {
  test('Given a row of a claim, when it is mapped, then it says who holds it and its bug, and nothing else', () => {
    expect(
      new ErrorSignatureMapper().toRecord({ runId: 'run-1', ticketKey: 'ACME-1' }),
    ).toStrictEqual({
      runId: 'run-1',
      ticketKey: 'ACME-1',
    });
  });
});

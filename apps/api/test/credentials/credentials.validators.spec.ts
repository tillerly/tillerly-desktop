import { describe, expect, test } from 'vitest';
import type { z } from 'zod';
import { CREDENTIAL_SECRET_MAX_CHARS } from '../../src/credentials/credentials.constants';
import {
  credentialInputBodySchema,
  credentialUpdateBodySchema,
} from '../../src/credentials/credentials.validators';

// What a credential's bodies accept of what a person or a script types: a username that is the
// account's email, and a secret no longer than CREDENTIAL_SECRET_MAX_CHARS — which, sent as a header,
// a vendor would refuse (431) after it was stored.
const TOO_LONG = 'x'.repeat(CREDENTIAL_SECRET_MAX_CHARS + 1);

// The paths of the fields a body is refused for.
const refusedPathsOf = (result: z.ZodSafeParseResult<object>): string[] =>
  result.success ? [] : result.error.issues.map((issue) => issue.path.join('.'));

describe('credentialInputBodySchema', () => {
  test.each([
    { field: 'token', body: { label: 'Bitbucket', token: TOO_LONG } },
    { field: 'apiKey', body: { label: 'Datadog', apiKey: TOO_LONG, applicationKey: 'k' } },
    { field: 'applicationKey', body: { label: 'Datadog', apiKey: 'k', applicationKey: TOO_LONG } },
    { field: 'username', body: { label: 'Jira', username: '<svg onload=alert(1)>@x', token: 't' } },
  ])(
    'Given a body whose $field the contract refuses, when it is read, then $field is refused',
    ({ field, body }) => {
      expect(refusedPathsOf(credentialInputBodySchema.safeParse(body))).toEqual([field]);
    },
  );

  test('Given the account email with spaces around it, and a token as long as it may be, when read, then both are kept, the email trimmed', () => {
    const longest = 'x'.repeat(CREDENTIAL_SECRET_MAX_CHARS);

    expect(
      credentialInputBodySchema.parse({
        label: 'Jira',
        username: ' ada@acme.example ',
        token: longest,
      }),
    ).toEqual({ label: 'Jira', username: 'ada@acme.example', token: longest });
  });
});

describe('credentialUpdateBodySchema', () => {
  test('Given a username that is no email, when a change is read, then it is refused', () => {
    expect(refusedPathsOf(credentialUpdateBodySchema.safeParse({ username: 'ada' }))).toEqual([
      'username',
    ]);
  });
});

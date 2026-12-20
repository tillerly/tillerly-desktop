import { describe, expect, test } from 'vitest';
import { ApiError } from '@/lib/http/client';
import { errorSentence } from './error-sentence';

// `errorSentence`, what a refusal says on screen: the errors bundle's sentence for a code it has
// (`BUSY_TRY_AGAIN`), the API's `message` for any other.
describe('errorSentence', () => {
  test('Given a refusal whose code the errors bundle has, when it is shown, then the bundle sentence is shown, not the API message', () => {
    // given: a transaction that conflicted every time it ran (D122)
    const busy = new ApiError(503, 'BUSY_TRY_AGAIN', 'The service is busy with the same data.');

    // when
    const sentence = errorSentence(busy);

    // then
    expect(sentence).toBe('The service is busy with other work right now. Try again in a moment.');
  });

  test("Given an organization's people asked for in the person's own tenant, when it is shown, then it says so in the glossary's words: Personal, never the tenant", () => {
    const sentence = errorSentence(
      new ApiError(403, 'NOT_AN_ORGANIZATION', 'An organization’s, in a tenant of its own.'),
    );

    expect(sentence).toBe(
      'Only an organization has teams, members and invitations: there are none in Personal.',
    );
    expect(sentence).not.toMatch(/tenant/i);
  });

  test('Given a refusal whose code the bundle does not have, when it is shown, then the API message is shown', () => {
    expect(errorSentence(new ApiError(404, 'RUN_NOT_FOUND', 'Run r1 not found'))).toBe(
      'Run r1 not found',
    );
  });
});

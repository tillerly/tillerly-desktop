import { describe, expect, test } from 'vitest';
import { ApiError } from './client';
import { errorSentence } from './error-sentence';

// How a refusal reads in the control panel: the errors bundle's sentence for a code it has, the
// API's message for one it does not.

describe('errorSentence', () => {
  test('Given a refusal whose code the errors bundle has, when it is shown, then the bundle sentence is shown, not the API message', () => {
    const busy = new ApiError(503, 'BUSY_TRY_AGAIN', 'The service is busy with the same data.');

    expect(errorSentence(busy)).toBe(
      'The service is busy with other work right now. Try again in a moment.',
    );
  });

  test('Given a refusal whose code the bundle does not have, when it is shown, then the API message is shown', () => {
    expect(
      errorSentence(new ApiError(403, 'NOT_A_SUPER_ADMIN', 'Only a super admin can do this.')),
    ).toBe('Only a super admin can do this.');
  });
});

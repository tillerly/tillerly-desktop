import { describe, expect, test } from 'vitest';
import { nextPageErrorOf } from './next-page';

describe('the failure of Load more', () => {
  test('Given the next page could not be read, when its failure is asked, then it is the error', () => {
    const error = new Error('Failed to fetch');

    expect(nextPageErrorOf({ isFetchNextPageError: true, error })).toBe(error);
  });

  test('Given a refresh failed but no next page was asked, when its failure is asked, then there is none: Async says it', () => {
    expect(
      nextPageErrorOf({ isFetchNextPageError: false, error: new Error('Failed to fetch') }),
    ).toBeNull();
  });
});

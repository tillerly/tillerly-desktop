import { describe, expect, test } from 'vitest';
import { tokenOfHash } from './link-token';

// The token of a link the API writes, an invitation's or a password link's: what follows the #,
// none when it is empty.
describe("The token of a link the API writes (an invitation's, a password link's)", () => {
  test('Given a link, when its token is read, then it is what follows the #, and none when it is empty', () => {
    expect(tokenOfHash('#abc123')).toBe('abc123');
    expect(tokenOfHash('#')).toBeNull();
    expect(tokenOfHash('')).toBeNull();
  });
});

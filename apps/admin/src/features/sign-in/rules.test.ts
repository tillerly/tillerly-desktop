import { describe, expect, test } from 'vitest';
import { nextPathOf, signInStateOf } from './next';

// Where a sign-in leads back to (D115): the page a person was sent away from, its query and hash
// kept; the home for no state, a state of another shape, another site by `//` or `/\`, or a whole
// URL.

describe('Where a sign-in leads back to (D115)', () => {
  test('Given the page a person was sent away from, when they sign in, then it is that page, its query and hash kept', () => {
    expect(nextPathOf(signInStateOf('/plans?status=open'))).toBe('/plans?status=open');
    expect(nextPathOf(signInStateOf('/join#tok-ezra'))).toBe('/join#tok-ezra');
  });

  test.each([
    ['no state', undefined],
    ['a state of another shape', { joined: true }],
    ['another site, by //', { next: '//evil.example/x' }],
    ['another site, by /\\\\', { next: '/\\\\evil.example' }],
    ['a whole URL', { next: 'https://evil.example' }],
  ])('Given %s, when the person signs in, then the home opens', (_case, state) => {
    expect(nextPathOf(state)).toBe('/');
  });
});

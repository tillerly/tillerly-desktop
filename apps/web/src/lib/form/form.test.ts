import { describe, expect, test } from 'vitest';
import { inputValueOf, orNull, soleOptionOf } from './form';

// What only the dashboard's forms call: `soleOptionOf` takes the one option of a list of one; `orNull`
// and `inputValueOf` are the two directions of an empty input, the API's null.
describe('soleOptionOf', () => {
  test('Given a list of one, when the form asks, then it takes that one; with none or several there is a choice', () => {
    expect([soleOptionOf(['jira']), soleOptionOf([]), soleOptionOf(['jira', 'linear'])]).toEqual([
      'jira',
      null,
      null,
    ]);
  });
});

describe('an empty input and the API’s null', () => {
  test('Given an empty input, when it is sent, then it is null; and null is shown as an empty input', () => {
    expect([orNull(''), orNull('checkout')]).toEqual([null, 'checkout']);
    expect([inputValueOf(null), inputValueOf('checkout')]).toEqual(['', 'checkout']);
  });
});

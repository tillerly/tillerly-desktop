import { describe, expect, test } from 'vitest';
import { retentionBody, retentionChoicesOf, retentionLoweringOf } from './retention';

// The log retention's rules (D119): the contract's choices in order, one set through the API
// outside them offered in its place; a shorter retention asked first, a longer or the same not; the
// body in days, the contract's.
describe('The log retention of Settings › Organization (D119)', () => {
  test("Given the organization's retention among the choices, then the choices are the contract's, in order", () => {
    expect(retentionChoicesOf(30)).toEqual([1, 7, 14, 30, 60, 90, 180, 365]);
  });

  test('Given a retention set through the API outside the choices, then it is offered among them, in its place', () => {
    expect(retentionChoicesOf(45)).toEqual([1, 7, 14, 30, 45, 60, 90, 180, 365]);
  });

  test('Given a shorter retention, then it asks first; a longer or the same one does not', () => {
    expect(retentionLoweringOf(30, 7)).toBe(7);
    expect(retentionLoweringOf(30, 90)).toBeNull();
    expect(retentionLoweringOf(30, 30)).toBeNull();
  });

  test("Given a choice of the select, then the body is the contract's, in days", () => {
    expect(retentionBody(14)).toEqual({ logRetentionDays: 14 });
    expect(() => retentionBody(0)).toThrow();
  });
});

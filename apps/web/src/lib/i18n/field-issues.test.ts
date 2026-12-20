import { describe, expect, test } from 'vitest';
import { i18n } from './i18n';
import { issueSentenceOf, issueValuesOf } from '@tillerly/ui/lib/form/field-issues';

// A field's refusal in the dashboard's words: the bounds of a field written in the current locale,
// none for a sentence with no bound, and a feature's issue read from its own bundle with the bounds
// in place.
//
// The package's molecule read with the dashboard's bundles: so it is the dashboard's test.

describe('issueValuesOf', () => {
  test('Given the bounds of a field, when its sentence states them, then they are written in the current locale', () => {
    expect(issueValuesOf({ key: 'plans:invalid.brief', values: { min: 1, max: 20_000 } })).toEqual({
      min: '1',
      max: '20,000',
    });
  });

  test('Given a sentence with no bound, when its values are read, then there are none', () => {
    expect(issueValuesOf({ key: 'plans:invalid.projectIds' })).toEqual({});
  });

  test("Given a feature's issue, when its sentence is asked for, then it is the feature's bundle, with the bounds in place", () => {
    expect(
      issueSentenceOf(i18n.t, { key: 'plans:invalid.title', values: { min: 3, max: 150 } }),
    ).toBe('Write a title of 3 to 150 characters.');
    expect(issueSentenceOf(i18n.t, { key: 'connectors:invalid.url' })).toBe(
      'Write a full URL starting with https:// — http:// only for an address on this machine.',
    );
  });
});

import { describe, expect, test } from 'vitest';
import { ATLASSIAN_DOCS } from '@/mocks/fixtures/workspace';
import {
  choiceShownOf,
  documentationChoiceOf,
  documentationDiffers,
  documentedOf,
} from './documentation-choice';
import { project } from '@/mocks/fixtures/plans';

// Where a plan publishes its ADRs and terms, on the page: no question for repositories sharing one
// Documentation or without one; the documented ones in the plan's order when they differ; the
// choice shown only while it is a documented repository of the plan, and sent only while the plan
// has it.

const withDocs = (id: string, change: Partial<typeof ATLASSIAN_DOCS> = {}) =>
  project({
    id,
    name: id,
    connectors: { tickets: null, documentation: { ...ATLASSIAN_DOCS, ...change }, logs: null },
  });

const CHECKOUT = withDocs('checkout');
const LENDING = withDocs('lending');
const OTHER_SPACE = withDocs('payments', { adrLocation: 'https://acme.atlassian.net/wiki/x/99' });
const BARE = project({
  id: 'bare',
  name: 'bare',
  connectors: { tickets: null, documentation: null, logs: null },
});
const PROJECTS = [CHECKOUT, LENDING, OTHER_SPACE, BARE];

describe('where a plan publishes its ADRs and terms', () => {
  test('Given repositories that share one Documentation, or one without any, when the plan is read, then it does not ask', () => {
    expect(documentationDiffers(PROJECTS, ['checkout', 'lending', 'bare'])).toBe(false);
  });

  test('Given repositories whose pages differ, when the plan is read, then it asks among the ones with a Documentation, in the plan’s order', () => {
    expect(documentationDiffers(PROJECTS, ['bare', 'payments', 'checkout'])).toBe(true);
    expect(documentedOf(PROJECTS, ['bare', 'payments', 'checkout']).map((p) => p.id)).toEqual([
      'payments',
      'checkout',
    ]);
  });

  test('Given a choice, when the select shows it, then it is the chosen one while it is a documented repository of the plan, else none: the page never guesses the API’s first', () => {
    expect(choiceShownOf(PROJECTS, ['payments', 'checkout'], 'checkout')).toBe('checkout');
    expect(choiceShownOf(PROJECTS, ['payments', 'checkout'], 'lending')).toBe('');
    expect(choiceShownOf(PROJECTS, ['payments', 'bare'], 'bare')).toBe('');
  });

  test('Given a choice, when the body is built, then it is sent only while the plan has that repository', () => {
    expect(documentationChoiceOf('checkout', ['checkout', 'payments'])).toBe('checkout');
    expect(documentationChoiceOf('checkout', ['payments'])).toBeNull();
    expect(documentationChoiceOf('', ['payments'])).toBeNull();
  });
});

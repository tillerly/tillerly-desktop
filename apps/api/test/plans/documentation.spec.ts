import { describe, expect, test } from 'vitest';
import { DocumentationUtils } from '../../src/plans/publishing/utils/documentation.utils';
import { documentationOf, projectRecord } from '../projects/project-fixtures';

// DocumentationUtils.publishesIn: the repository chosen when it is one of the plan's, whatever its
// Documentation; else, or for an id the plan does not have, the first repository in the plan's
// order with a Documentation; none without one.
//
// Seen failing with the chosen one ignored.

const documentation = new DocumentationUtils();

const CHECKOUT = projectRecord('checkout');
const PAYMENTS = projectRecord('payments', { documentation: documentationOf() });
const LENDING = projectRecord('lending', { documentation: documentationOf() });

describe('DocumentationUtils.publishesIn: the repository a plan publishes its ADRs and terms on', () => {
  test('Given the repository the human chose, one of the plan’s, when it is asked, then it is that one, whatever its Documentation', () => {
    expect(
      documentation.publishesIn({ repositories: [PAYMENTS, LENDING], chosenId: 'p-lending' }),
    ).toBe(LENDING);
    expect(
      documentation.publishesIn({ repositories: [CHECKOUT, PAYMENTS], chosenId: 'p-checkout' }),
    ).toBe(CHECKOUT);
  });

  test('Given none chosen, or one that is not a repository of the plan, when it is asked, then it is the first repository, in the plan’s order, with a Documentation', () => {
    expect(
      documentation.publishesIn({ repositories: [CHECKOUT, LENDING, PAYMENTS], chosenId: null }),
    ).toBe(LENDING);
    expect(
      documentation.publishesIn({ repositories: [CHECKOUT, PAYMENTS], chosenId: 'p-gone' }),
    ).toBe(PAYMENTS);
  });

  test('Given no repository with a Documentation, when it is asked, then there is none', () => {
    expect(documentation.publishesIn({ repositories: [CHECKOUT], chosenId: null })).toBeNull();
    expect(documentation.publishesIn({ repositories: [], chosenId: 'p-checkout' })).toBeNull();
  });
});

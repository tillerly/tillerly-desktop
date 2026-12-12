import { describe, expect, test } from 'vitest';
import { REPOSITORIES_NOTICE } from '../../src/plans/plans.constants';
import { PlanRepositoriesUtils } from '../../src/plans/utils/plan-repositories.utils';
import type { ProjectRecord } from '../../src/projects/projects.interface';
import { projectRecord } from '../projects/project-fixtures';
import { planOf } from './plan-fixtures';

// PlanRepositoriesUtils alone: the conversation's notice of a change of a plan's repositories — who
// made it and "it" for one added, "The planner" and "them" for two, the added sentence before the
// removed one, nothing for no change — and the names of one, two and three repositories in a
// sentence.

const repositories = new PlanRepositoriesUtils();

const API = projectRecord('api');
const BILLING = projectRecord('billing');
const LEDGER = projectRecord('ledger');
const CHECKOUT = projectRecord('checkout');

// A change of a plan on checkout: what it adds, what it takes out, among the member's projects.
const changeOf = (added: readonly ProjectRecord[], removed: readonly ProjectRecord[]) => ({
  plan: planOf({ projects: [CHECKOUT, API] }),
  addProjectIds: added.map(({ id }) => id),
  removeProjectIds: removed.map(({ id }) => id),
  projects: [CHECKOUT, API, BILLING, LEDGER],
});

describe('The notice of a change of a plan’s repositories, naming who made it', () => {
  test('Given Ada adding billing, when the conversation is told, then it names her, billing, and that the planner reads it from its next turn', () => {
    expect(repositories.noticeOf(changeOf([BILLING], []), 'Ada')).toBe(
      'Ada added billing to the plan. The planner reads it from its next turn.',
    );
  });

  test('Given the planner adding billing and ledger, when the conversation is told, then it names itself, both, and "them"', () => {
    expect(
      repositories.noticeOf(changeOf([BILLING, LEDGER], []), REPOSITORIES_NOTICE.planner),
    ).toBe(
      'The planner added billing and ledger to the plan. The planner reads them from its next turn.',
    );
  });

  test('Given Ada adding billing and taking api out, when the conversation is told, then the added sentence comes first, then the removed one', () => {
    expect(repositories.noticeOf(changeOf([BILLING], [API]), 'Ada')).toBe(
      'Ada added billing to the plan. The planner reads it from its next turn. Ada took api out of the plan.',
    );
  });

  test('Given a change that adds and takes out nothing, when the conversation is told, then nothing is', () => {
    expect(repositories.noticeOf(changeOf([], []), 'Ada')).toBeNull();
  });

  test('Given one, two and three repositories, when they are named in a sentence, then "api", "api and billing", "api, billing and ledger"', () => {
    expect([
      repositories.namesOf([API]),
      repositories.namesOf([API, BILLING]),
      repositories.namesOf([API, BILLING, LEDGER]),
    ]).toEqual(['api', 'api and billing', 'api, billing and ledger']);
  });
});

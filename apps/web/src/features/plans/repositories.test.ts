import { describe, expect, test } from 'vitest';
import { planDetail, PROJECTS, project } from '@/mocks/fixtures/plans';
import {
  newPlanCandidatesOf,
  noCandidateOf,
  addableOf,
  isRemovable,
  OFFER_DISABLED,
  offerOf,
  pickerLegendOf,
  repositoryNamesOf,
  toggled,
} from './repositories';

// The repositories offered to a plan: to a new one, those in the folder, enabled first then by
// name, a search keeping the checked ones; to an existing one, the other enabled ones, and taking
// one out only while two are left; which one cannot be checked; an id toggled; names in a sentence.

const names = (projects: readonly { name: string }[]) =>
  projects.map((candidate) => candidate.name);

describe('newPlanCandidatesOf', () => {
  test('Given repositories enabled, disabled and gone from the folder, when a new plan lists them, then those in the folder come, the enabled first, then by name', () => {
    expect(names(newPlanCandidatesOf(PROJECTS, { selected: [], search: '' }))).toEqual([
      'acme-instalments-api',
      'acme-loan-checkout-web',
      'acme-merchant-portal',
    ]);
  });

  test('Given a search, when a new plan lists them, then it matches the name in any case, and a checked repository stays listed', () => {
    expect(
      names(
        newPlanCandidatesOf(PROJECTS, { selected: ['project-instalments'], search: '  CHECKOUT ' }),
      ),
    ).toEqual(['acme-instalments-api', 'acme-loan-checkout-web']);
  });
});

describe('addableOf', () => {
  test('Given repositories in the folder, disabled, gone, and one the plan has, when + Add repository lists them, then the other enabled ones in the folder, by name', () => {
    const projects = [
      project({ id: 'project-merchant', name: 'acme-merchant-portal', enabled: false }),
      project(),
      project({ id: 'project-legacy', name: 'acme-legacy', present: false }),
      project({ id: 'project-api', name: 'acme-instalments-api' }),
    ];
    expect(names(addableOf(projects, [project().id]))).toEqual(['acme-instalments-api']);
  });

  test('Given a plan with one repository, then two, when taking one out is offered, then only with two', () => {
    const repository = planDetail().repositories[0];
    expect([isRemovable([repository]), isRemovable([repository, repository])]).toEqual([
      false,
      true,
    ]);
  });
});

describe('offerOf', () => {
  test('Given a repository enabled, one not enabled, the same in the plan, and one of the plan gone from the folder, when each is offered, then only the one not enabled outside the plan cannot be checked', () => {
    const disabled = project({ id: 'project-merchant', enabled: false });
    const gone = project({ id: 'project-backoffice', present: false });

    expect(offerOf(project(), [])).toBe('offered');
    expect(offerOf(disabled, [])).toBe('notEnabled');
    expect(offerOf(disabled, ['project-merchant'])).toBe('offered');
    expect(offerOf(gone, ['project-backoffice'])).toBe('notPresent');
    expect(
      (['offered', 'notEnabled', 'notPresent'] as const).filter((offer) => OFFER_DISABLED[offer]),
    ).toEqual(['notEnabled']);
  });
});

describe('toggled', () => {
  test('Given a list of ids, when one is toggled twice, then it is added at the end, then removed', () => {
    expect(toggled(['project-checkout'], 'project-instalments')).toEqual([
      'project-checkout',
      'project-instalments',
    ]);
    expect(toggled(['project-checkout', 'project-instalments'], 'project-checkout')).toEqual([
      'project-instalments',
    ]);
  });
});

describe('repositoryNamesOf', () => {
  test('Given two repositories, when they are named in a sentence, then they are listed with a comma', () => {
    expect(
      repositoryNamesOf([{ name: 'acme-loan-checkout-web' }, { name: 'acme-instalments-api' }]),
    ).toBe('acme-loan-checkout-web, acme-instalments-api');
  });
});

describe('noCandidateOf', () => {
  test('Given repositories in the folder, then none there or none at all, when a new plan lists none, then a search matched none, else there is no repository yet and where they come from', () => {
    expect(noCandidateOf(PROJECTS)).toBe('newPlan.noMatch');
    expect(noCandidateOf([project({ id: 'gone', present: false })])).toBe('newPlan.noRepository');
    expect(noCandidateOf([])).toBe('newPlan.noRepository');
  });
});

describe('pickerLegendOf', () => {
  test('Given none checked, then one, when the legend of a new plan’s repositories is written, then it counts them once there is one', () => {
    expect([pickerLegendOf(0), pickerLegendOf(1)]).toEqual([
      'newPlan.repositories',
      'newPlan.repositoriesPicked',
    ]);
  });
});

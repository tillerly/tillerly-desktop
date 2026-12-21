import { describe, expect, test } from 'vitest';
import { PlanRulesUtils } from '../../src/plans/utils/plan-rules.utils';
import { PlanAlreadyPublishing } from '../../src/runs/runs.errors';
import { createPlanBodySchema, updatePlanBodySchema } from '../../src/plans/plans.validators';
import { projectRecord } from '../projects/project-fixtures';
import { planOf, planTicket } from './plan-fixtures';

// The rules of a plan's body and change (PlanRulesUtils): the repository it publishes on one of its
// own; the repositories a change adds enabled, never none left, the names the planner gives each
// naming one project; a ticket in a repository taken out and an epic changed under a published
// ticket refused first, in that order; the plan of a Builder ticket not deleted; why a held write
// matched nothing — gone, another member's, being published, else changed meanwhile.
//
// Seen failing with the documentation row made to hold.

const rules = new PlanRulesUtils();

const CHECKOUT = projectRecord('checkout');
const PAYMENTS = projectRecord('payments');

const NEW_PLAN = {
  title: 'Checkout retries',
  projectIds: ['p-checkout', 'p-payments'],
  brief: 'Retry on a timeout',
};

describe('The repository a plan publishes on, in its body', () => {
  test('Given a new plan naming one of its repositories to publish on, none, or nothing, when it is checked, then it passes', () => {
    for (const documentationProjectId of ['p-payments', null, undefined]) {
      expect(
        rules.createRefusal(createPlanBodySchema.parse({ ...NEW_PLAN, documentationProjectId })),
      ).toBeNull();
    }
  });

  test('Given a new plan naming a repository it does not have, when it is checked, then it is refused DOCUMENTATION_PROJECT_NOT_IN_PLAN', () => {
    expect(
      rules.createRefusal(
        createPlanBodySchema.parse({ ...NEW_PLAN, documentationProjectId: 'p-lending' }),
      ),
    ).toMatchObject({ code: 'DOCUMENTATION_PROJECT_NOT_IN_PLAN' });
  });

  test('Given an empty repository to publish on, when the body is read, then it is refused: none is null', () => {
    expect(updatePlanBodySchema.safeParse({ documentationProjectId: ' ' }).success).toBe(false);
    expect(updatePlanBodySchema.parse({ documentationProjectId: null })).toEqual({
      documentationProjectId: null,
    });
  });
});

describe('PlanRulesUtils.changeRefusal: what a change of a plan must respect', () => {
  const plan = planOf({ projects: [CHECKOUT, PAYMENTS] });

  test('Given a change naming one of the repositories the plan has once changed, when it is checked, then it passes', () => {
    expect(
      rules.changeRefusal({
        plan,
        input: { documentationProjectId: 'p-payments' },
        repositories: ['p-checkout', 'p-payments'],
        added: [],
      }),
    ).toBeNull();
  });

  test('Given a change naming a repository it takes out, or one the plan never had, when it is checked, then it is refused DOCUMENTATION_PROJECT_NOT_IN_PLAN', () => {
    expect(
      rules.changeRefusal({
        plan,
        input: { removeProjectIds: ['p-payments'], documentationProjectId: 'p-payments' },
        repositories: ['p-checkout'],
        added: [],
      }),
    ).toMatchObject({ code: 'DOCUMENTATION_PROJECT_NOT_IN_PLAN' });
    expect(
      rules.changeRefusal({
        plan,
        input: { documentationProjectId: 'p-lending' },
        repositories: ['p-checkout', 'p-payments'],
        added: [],
      }),
    ).toMatchObject({ code: 'DOCUMENTATION_PROJECT_NOT_IN_PLAN' });
  });

  test('Given a change that only takes out the repository the plan publishes on, when it is checked, then it passes: the write leaves it to none', () => {
    expect(
      rules.changeRefusal({
        plan: { ...plan, documentationProjectId: 'p-payments' },
        input: { removeProjectIds: ['p-payments'] },
        repositories: ['p-checkout'],
        added: [],
      }),
    ).toBeNull();
  });

  test('Given a repository taken out with a ticket in it, or the epic changed under a published ticket, when it is checked, then each is refused first, in that order', () => {
    expect(
      rules.changeRefusal({
        plan,
        input: { removeProjectIds: ['p-checkout'], documentationProjectId: 'p-lending' },
        repositories: ['p-payments'],
        added: [],
      }),
    ).toMatchObject({
      code: 'TICKET_OF_REMOVED_REPOSITORY',
      message: expect.stringContaining('T1'),
    });
    expect(
      rules.changeRefusal({
        plan: { ...plan, tickets: [planTicket({ ticketKey: 'ACME-1' })] },
        input: { epicKey: 'ACME-9', documentationProjectId: 'p-lending' },
        repositories: ['p-checkout', 'p-payments'],
        added: [],
      }),
    ).toMatchObject({ code: 'EPIC_FIXED_BY_PUBLISHED_TICKETS' });
  });
});

describe('PlanRulesUtils: the repositories a change adds to a plan', () => {
  const plan = planOf({ projects: [CHECKOUT] });
  const LENDING = projectRecord('lending', {}, { enabled: false });

  test('Given a change adding an enabled repository, when it is checked, then it passes', () => {
    expect(
      rules.changeRefusal({
        plan,
        input: { addProjectIds: ['p-payments'] },
        repositories: ['p-checkout', 'p-payments'],
        added: [PAYMENTS],
      }),
    ).toBeNull();
  });

  test('Given a change adding a repository that is not enabled, when it is checked, then it is refused REPOSITORY_NOT_ENABLED before any other rule, naming it and where to enable it', () => {
    expect(
      rules.changeRefusal({
        plan,
        input: { addProjectIds: ['p-lending'], documentationProjectId: 'p-payments' },
        repositories: ['p-lending'],
        added: [PAYMENTS, LENDING],
      }),
    ).toMatchObject({
      code: 'REPOSITORY_NOT_ENABLED',
      message: 'lending is not enabled: enable it on Settings › Projects, then add it to the plan',
    });
  });

  test('Given a change that leaves the plan no repository, when it is checked, then it is refused PLAN_WITHOUT_REPOSITORY before any other rule', () => {
    expect(
      rules.changeRefusal({
        plan,
        input: { removeProjectIds: ['p-checkout'], addProjectIds: ['p-lending'] },
        repositories: [],
        added: [LENDING],
      }),
    ).toMatchObject({ code: 'PLAN_WITHOUT_REPOSITORY' });
  });

  test("Given names the planner gives, when they are checked, then those that each name one of the member's projects pass, enabled or not; one naming none is refused UNKNOWN_REPOSITORY_NAMES with the names it could give, and one naming several AMBIGUOUS_REPOSITORY_NAME with their slugs", () => {
    const projects = [CHECKOUT, PAYMENTS, LENDING];
    const match = (name: string, ...named: typeof projects) => ({ name, projects: named });

    expect(
      rules.namesRefusal({
        projects,
        matches: [match('payments', PAYMENTS), match('lending', LENDING)],
      }),
    ).toBeNull();
    expect(
      rules.namesRefusal({ projects, matches: [match('payments', PAYMENTS), match('ledger')] }),
    ).toMatchObject({
      code: 'UNKNOWN_REPOSITORY_NAMES',
      message: 'No repository is named ledger: the repositories are checkout, payments, lending',
    });
    expect(
      rules.namesRefusal({ projects, matches: [match('payments', PAYMENTS, LENDING)] }),
    ).toMatchObject({ code: 'AMBIGUOUS_REPOSITORY_NAME' });
  });
});

describe('Deleting a plan from Plans (D50)', () => {
  test('Given a plan of Plans, when its deletion is checked, then it may be deleted', () => {
    expect(rules.deleteRefusal({ plan: planOf() })).toBeNull();
  });

  test('Given the plan of a Builder ticket, when its deletion is checked, then it is refused: it goes with its cancel', () => {
    const ofBuilder = planOf({
      builderTicket: { id: 'bt-7', key: 'ACME-7', startedWithoutPlan: false },
    });

    expect(rules.deleteRefusal({ plan: ofBuilder })).toMatchObject({
      code: 'PLAN_OF_A_BUILDER_TICKET',
      message: expect.stringContaining('ACME-7'),
    });
  });
});

describe('Why a write that holds the plan matched nothing', () => {
  const plan = planOf();
  const viewer = { tenantId: 'org-acme', memberId: plan.owner.memberId };
  const publishing = new PlanAlreadyPublishing();

  test('Given the plan read again, when the refusal is said, then gone, another member’s, being published — in that order — and as the write said it of a plan being published', () => {
    expect(rules.heldRefusal({ id: 'plan-9', viewer, plan: null, publishing })).toMatchObject({
      code: 'PLAN_NOT_FOUND',
    });
    expect(
      rules.heldRefusal({
        id: plan.id,
        viewer: { ...viewer, memberId: 'member-lucia' },
        plan: { ...plan, status: 'publishing' },
        publishing,
      }),
    ).toMatchObject({ code: 'PLAN_NOT_YOURS' });
    expect(
      rules.heldRefusal({
        id: plan.id,
        viewer,
        plan: { ...plan, status: 'publishing' },
        publishing,
      }),
    ).toBe(publishing);
  });

  test('Given a plan its owner’s again and not being published, when the refusal is said, then it changed while they wrote, and is to be read again', () => {
    expect(rules.heldRefusal({ id: plan.id, viewer, plan, publishing })).toMatchObject({
      code: 'PLAN_CHANGED_MEANWHILE',
    });
  });
});

describe('The plan of a ticket started without a plan (D228)', () => {
  test.each([
    ['a plan of Plans', null, null],
    ['the plan of a ticket started with a plan', null, false],
    ['the plan of a ticket started without a plan', 'PLAN_WITHOUT_PLANNER', true],
  ] as const)(
    'Given %s, when a message to its planner is checked, then it is refused: %s',
    (_what, code, startedWithoutPlan) => {
      const plan = planOf({
        builderTicket:
          startedWithoutPlan === null ? null : { id: 'bt-7', key: 'ACME-7', startedWithoutPlan },
      });

      expect(rules.messageRefusal(plan)?.code ?? null).toBe(code);
    },
  );

  test.each([
    ['its plan Step skipped', true, ['skipped']],
    ['its plan Step pending, running or done', false, ['pending']],
    ['no plan Step read', false, []],
  ] as const)(
    'Given a Builder ticket with %s, when its plan is read, then it was started without a plan: %s',
    (_what, started, states) => {
      expect(rules.startedWithoutPlan(states.map((state) => ({ state })))).toBe(started);
    },
  );
});

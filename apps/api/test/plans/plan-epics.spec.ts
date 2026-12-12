import { describe, expect, test } from 'vitest';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import type { SitedRepository } from '../../src/plans/plans.interface';
import { createPlanBodySchema, planEpicsQuerySchema } from '../../src/plans/plans.validators';
import { PlanEpicsUtils } from '../../src/plans/utils/plan-epics.utils';
import type { TrackerEpic } from '../../src/connectors/trackers/trackers.types';

// The open epics a plan is chosen from: one search per site, each project once and no label, none
// for a repository without Tickets or a site; the epics in the order of the sites, each key once, a
// site that cannot be read named; a new plan without an epic has none, an existing and a new one at
// once refused; the query's ids split and trimmed, none refused.
//
// Seen failing with each project named twice and with the epics not deduplicated.

const epics = new PlanEpicsUtils(new ErrorUtils());

const SITE = 'https://acme.atlassian.net';

const repository = (projectKey: string, siteUrl: string | null = SITE): SitedRepository => ({
  tickets: {
    role: 'tickets',
    connectorId: 'c-jira',
    connectorKey: 'jira',
    connectorName: 'Jira',
    tracker: 'jira',
    builtIn: false,
    url: siteUrl,
    projectKey,
    label: 'team-checkout',
  },
  siteUrl,
});

const epic = (key: string, summary = `Epic ${key}`): TrackerEpic => ({ key, summary });

describe('PlanEpicsUtils.searchesOf', () => {
  test('Given three repositories on one site, two of them in one project, when their epics are searched, then one search names each project once, and no label', () => {
    expect(
      epics.searchesOf([repository('ACME'), repository('ACME'), repository('PAY', `${SITE}/`)]),
    ).toEqual([{ tracker: 'jira', siteUrl: SITE, projectKeys: ['ACME', 'PAY'] }]);
  });

  test('Given repositories on two sites, when their epics are searched, then each site is searched on its own', () => {
    expect(
      epics.searchesOf([repository('ACME'), repository('OPS', 'https://ops.atlassian.net')]),
    ).toEqual([
      { tracker: 'jira', siteUrl: SITE, projectKeys: ['ACME'] },
      { tracker: 'jira', siteUrl: 'https://ops.atlassian.net', projectKeys: ['OPS'] },
    ]);
  });

  test('Given a repository with no Tickets connector and one whose site is not known, when their epics are searched, then neither is', () => {
    expect(epics.searchesOf([{ tickets: null, siteUrl: null }, repository('ACME', null)])).toEqual(
      [],
    );
  });
});

describe('PlanEpicsUtils.outcomesOf', () => {
  const searches = [
    { tracker: 'jira' as const, siteUrl: SITE, projectKeys: ['ACME'] },
    { tracker: 'jira' as const, siteUrl: 'https://ops.atlassian.net', projectKeys: ['OPS'] },
  ];

  test('Given two sites that answered, when their epics are listed, then they come in the order of the sites, each key once', () => {
    const view = epics.outcomesOf(searches, [
      { status: 'fulfilled', value: [epic('ACME-2'), epic('ACME-1')] },
      { status: 'fulfilled', value: [epic('ACME-1'), epic('OPS-7')] },
    ]);

    expect(view).toEqual({ epics: [epic('ACME-2'), epic('ACME-1'), epic('OPS-7')], failures: [] });
  });

  test('Given a site that cannot be read, when the epics are listed, then it is named with why and the other site is listed', () => {
    const view = epics.outcomesOf(searches, [
      { status: 'rejected', reason: new Error('Jira refused the token') },
      { status: 'fulfilled', value: [epic('OPS-7')] },
    ]);

    expect(view).toEqual({
      epics: [epic('OPS-7')],
      failures: [{ tracker: 'jira', siteUrl: SITE, message: 'Jira refused the token' }],
    });
  });
});

describe('the epic of a new plan', () => {
  const plan = { title: 'Refund badge', projectIds: ['p-checkout'], brief: 'Show it' };

  test('Given no epic chosen, when the plan is created, then it has none: no key, no new epic', () => {
    expect(createPlanBodySchema.parse(plan)).toMatchObject({ createEpic: false });
  });

  test('Given an existing epic and a new one at once, when the plan is created, then it is refused', () => {
    expect(
      createPlanBodySchema.safeParse({ ...plan, epicKey: 'ACME-1', createEpic: true }).success,
    ).toBe(false);
  });
});

describe('planEpicsQuerySchema', () => {
  test('Given repositories comma-separated, when parsed, then each is one id, the search trimmed', () => {
    expect(planEpicsQuerySchema.parse({ projectIds: 'p-1, p-2,', search: ' bbva ' })).toEqual({
      projectIds: ['p-1', 'p-2'],
      search: 'bbva',
    });
  });

  test('Given no repository, when parsed, then it is refused', () => {
    expect(planEpicsQuerySchema.safeParse({ projectIds: ' , ' }).success).toBe(false);
  });
});

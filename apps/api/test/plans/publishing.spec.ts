import { PlanRulesUtils } from '../../src/plans/utils/plan-rules.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { describe, expect, test } from 'vitest';
import { TicketTrackersService } from '../../src/connectors/trackers/ticket-trackers.service';
import { TrackerSitesUtils } from '../../src/connectors/trackers/utils/tracker-sites.utils';
import { SiteUrlUtils } from '../../src/common/utils/site-url.utils';
import { PlanPublishingService } from '../../src/plans/publishing/plan-publishing.service';
import type { PlanDraftRepository } from '../../src/plans/drafts/plan-draft.repository';
import { PlanMapper } from '../../src/plans/plan.mapper';
import type { PlanRepository } from '../../src/plans/plan.repository';
import type { PlanConversationRepository } from '../../src/plans/plan-conversation.repository';
import type { PlanPublishingRepository } from '../../src/plans/publishing/plan-publishing.repository';
import { PLANNED_LABEL } from '../../src/plans/publishing/publishing.constants';
import type { PlanRecord, PlanSummaryRecord } from '../../src/plans/plans.interface';
import type {
  PublishingOutcome,
  PublishingStart,
} from '../../src/plans/publishing/publishing.interface';
import type { PublishPlanBody } from '../../src/plans/publishing/publishing.types';
import type { PlansService } from '../../src/plans/plans.service';
import { PublishRulesUtils } from '../../src/plans/publishing/utils/publish-rules.utils';
import { TicketSummaryUtils } from '../../src/plans/publishing/utils/ticket-summary.utils';
import { ProjectMapper } from '../../src/projects/project.mapper';
import { DocumentationUtils } from '../../src/plans/publishing/utils/documentation.utils';
import { RepositoryNameUtils } from '../../src/projects/utils/repository-name.utils';
import { ScheduleUtils } from '../../src/triage-schedules/utils/schedule.utils';
import { TriageScheduleMapper } from '../../src/triage-schedules/triage-schedule.mapper';
import type { RunQueueService } from '../../src/runs/queue/run-queue.service';
import type { RunQueriesService } from '../../src/runs/views/run-queries.service';
import { NewTicketFieldsUtils } from '../../src/runs/utils/new-ticket-fields.utils';
import type { OwnerRef } from '../../src/tenancy/tenancy.interface';
import { documentationOf, projectRecord, ticketsOf } from '../projects/project-fixtures';
import { ADR, planOf, planTicket, TERM } from './plan-fixtures';
import { OWNER } from '../tenancy/owner-fixtures';
import { OwnerUtils } from '../../src/tenancy/utils/owner.utils';
import { DateFormatUtils } from '../../src/common/utils/date-format.utils';

// `PlanPublishingService` over stand-ins of its edges, with the real `DocumentationUtils`,
// `PublishRulesUtils` and `TicketTrackersService`: Publish refused `DOCUMENTATION_PAGE_NOT_SET`
// while an ADR or a term has no page to go to, let through otherwise, the earlier refusals in their
// order; published without the documentation as the member agreed (D135), what has no page left
// out and `finish` judging the rest; the repository Publish stores; what the publisher reads of the
// plan. And `PlanMapper.toSummary`: where a plan publishes, what Publish leaves out, what the list
// counts (D122), its owner and whether the viewer may reassign it; `toDetailView` and
// `toPlannerPlan` writing a plan whole.
const ADRS = 'https://acme.atlassian.net/wiki/spaces/ENG/pages/43/Decisions';
const DOMAIN = 'https://acme.atlassian.net/wiki/spaces/ENG/pages/44/Domain+model';

const CHECKOUT = projectRecord('checkout', { tickets: ticketsOf({ label: 'checkout' }) });
const PAYMENTS = projectRecord('payments', {
  documentation: documentationOf({ adrLocation: ADRS, domainLocation: DOMAIN }),
});
const LENDING = projectRecord('lending', {
  documentation: documentationOf({ adrLocation: ADRS }),
});

// The owner of the plans, as MembersService.ownersOf reads them.
const OWNER_VIEW = { id: OWNER.memberId, name: 'Ada' };

// Publish as the dashboard asks it: the documentation required, or left out as the human agreed.
const ASKED: PublishPlanBody = { withoutDocumentation: false };
const AGREED: PublishPlanBody = { withoutDocumentation: true };

const publishingOver = (plan: PlanRecord, plannerAnswering = false) => {
  const enqueued: string[] = [];
  const started: PublishingStart[] = [];
  const finished: PublishingOutcome[] = [];
  const service = new PlanPublishingService(
    {
      getOrThrow: () => Promise.resolve(plan),
      getOwnedOrThrow: () => Promise.resolve(plan),
    } as unknown as PlansService,
    { findById: () => Promise.resolve(plan) } as unknown as PlanRepository,
    {
      startPublishing: (_owner: OwnerRef, start: PublishingStart) => {
        started.push(start);
        return Promise.resolve(1);
      },
      finishPublishing: (_planId: string, outcome: PublishingOutcome) => {
        finished.push(outcome);
        return Promise.resolve(true);
      },
    } as unknown as PlanPublishingRepository,
    {} as PlanDraftRepository,
    {} as PlanConversationRepository,
    {
      enqueuePublish: (id: string) => {
        enqueued.push(id);
        return Promise.resolve();
      },
    } as unknown as RunQueueService,
    {
      hasActivePlannerTurn: () => Promise.resolve(plannerAnswering),
    } as unknown as RunQueriesService,
    new NewTicketFieldsUtils(),
    new TicketSummaryUtils(new RepositoryNameUtils()),
    new TicketTrackersService([], new TrackerSitesUtils(new SiteUrlUtils())),
    new DocumentationUtils(),
    new PublishRulesUtils(),
    new DateFormatUtils(),
  );
  return { enqueued, started, finished, service };
};

describe('Publish: the ADRs and terms of a plan need the Documentation it publishes on', () => {
  test.each([
    [
      'an ADR, and no repository with a Documentation',
      planOf({ projects: [CHECKOUT], adrs: [ADR] }),
      'None of the repositories of the plan has a Documentation: choose one on Settings › Projects',
    ],
    [
      'a domain term, and no repository with a Documentation',
      planOf({ projects: [CHECKOUT], domainTerms: [TERM] }),
      'None of the repositories of the plan has a Documentation: choose one on Settings › Projects',
    ],
    [
      'an ADR, publishing on a repository whose Documentation names no ADRs’ index',
      planOf({
        projects: [CHECKOUT, PAYMENTS],
        adrs: [ADR],
        documentationProjectId: 'p-checkout',
      }),
      "Choose the ADRs' index of checkout on Settings › Projects",
    ],
    [
      'a domain term, publishing on a repository with only the ADRs’ index',
      planOf({ projects: [CHECKOUT, LENDING, PAYMENTS], adrs: [ADR], domainTerms: [TERM] }),
      'Choose the domain model page of lending on Settings › Projects',
    ],
  ])(
    'Given a plan with %s, when it is published, then it is refused DOCUMENTATION_PAGE_NOT_SET, naming the repository and the page, and no publisher starts',
    async (_, plan, message) => {
      const { enqueued, service } = publishingOver(plan);

      await expect(service.start(OWNER, 'plan-1', ASKED)).rejects.toMatchObject({
        code: 'DOCUMENTATION_PAGE_NOT_SET',
        message,
      });
      expect(enqueued).toEqual([]);
    },
  );

  test.each([
    ['tickets only, and no repository with a Documentation', planOf({ projects: [CHECKOUT] })],
    [
      'an ADR, on the first repository with a Documentation, which names its ADRs’ index',
      planOf({ projects: [CHECKOUT, LENDING], adrs: [ADR] }),
    ],
    [
      'an ADR and a term, on the repository chosen, which names both pages',
      planOf({
        projects: [LENDING, PAYMENTS],
        adrs: [ADR],
        domainTerms: [TERM],
        documentationProjectId: 'p-payments',
      }),
    ],
    [
      'an ADR and a term already published, and no Documentation',
      planOf({
        projects: [CHECKOUT],
        adrs: [
          {
            id: ADR.id,
            title: ADR.title,
            tags: ADR.tags,
            body: ADR.body,
            pageId: ADR.pageId,
            pageUrl: `${ADRS}/1`,
            publishError: ADR.publishError,
            publishedAt: ADR.publishedAt,
          },
        ],
        domainTerms: [
          {
            id: TERM.id,
            term: TERM.term,
            definition: TERM.definition,
            publishError: TERM.publishError,
            publishedAt: new Date(),
          },
        ],
      }),
    ],
  ])('Given a plan with %s, when it is published, then the publisher starts', async (_, plan) => {
    const { enqueued, service } = publishingOver(plan);

    await service.start(OWNER, 'plan-1', ASKED);

    expect(enqueued).toEqual(['plan-1']);
  });

  test('Given a plan being published, with no ticket, or with the planner answering, when it is published, then each is refused as before, in that order', async () => {
    await expect(
      publishingOver(planOf({ status: 'publishing', tickets: [], adrs: [ADR] })).service.start(
        OWNER,
        'plan-1',
        ASKED,
      ),
    ).rejects.toMatchObject({ code: 'PLAN_ALREADY_PUBLISHING' });
    await expect(
      publishingOver(planOf({ tickets: [], adrs: [ADR] })).service.start(OWNER, 'plan-1', ASKED),
    ).rejects.toMatchObject({ code: 'NOTHING_TO_PUBLISH' });
    await expect(
      publishingOver(planOf({ adrs: [ADR] }), true).service.start(OWNER, 'plan-1', ASKED),
    ).rejects.toMatchObject({ code: 'DOCUMENTATION_PAGE_NOT_SET' });
    await expect(
      publishingOver(planOf(), true).service.start(OWNER, 'plan-1', ASKED),
    ).rejects.toMatchObject({
      code: 'PLANNER_STILL_ANSWERING',
    });
  });
});

describe('Publish without the documentation, as the human agreed: the ADRs and terms with no page are left out', () => {
  const PUBLISHED_TICKET = planTicket({ ticketKey: 'ACME-1', publishedAt: new Date() });

  test.each([
    ['an ADR and a term, and no repository with a Documentation', [CHECKOUT], null],
    [
      'an ADR and a term, publishing on a repository with only the ADRs’ index',
      [LENDING],
      'p-lending',
    ],
  ])(
    'Given a plan with %s, when it is published with the human’s agreement, then the publisher starts on the repository resolved',
    async (_, projects, documentationProjectId) => {
      const { started, enqueued, service } = publishingOver(
        planOf({ projects, adrs: [ADR], domainTerms: [TERM] }),
      );

      await service.start(OWNER, 'plan-1', AGREED);

      expect(started).toEqual([{ planId: 'plan-1', documentationProjectId }]);
      expect(enqueued).toEqual(['plan-1']);
    },
  );

  test('Given a plan with an ADR and a term and no repository with a Documentation, when the publisher reads it, then it lists neither', async () => {
    const payload = await publishingOver(
      planOf({ projects: [CHECKOUT], adrs: [ADR], domainTerms: [TERM] }),
    ).service.payload(OWNER, 'plan-1');

    expect(payload.adrs).toEqual([]);
    expect(payload.domainTerms).toEqual([]);
    expect(payload.tickets).toHaveLength(1);
  });

  test('Given a plan publishing on a repository with only the ADRs’ index, when the publisher reads it, then it lists the ADR and not the term', async () => {
    const payload = await publishingOver(
      planOf({ projects: [LENDING], adrs: [ADR], domainTerms: [TERM] }),
    ).service.payload(OWNER, 'plan-1');

    expect(payload.adrs.map((adr) => adr.id)).toEqual(['adr-1']);
    expect(payload.domainTerms).toEqual([]);
  });

  test.each([
    ['no repository with a Documentation', [CHECKOUT], 'published'],
    ['a repository with only the ADRs’ index', [LENDING], 'publish_failed'],
    ['a repository with both pages', [PAYMENTS], 'publish_failed'],
  ])(
    'Given a plan whose tickets are published and whose ADR and term are not, on %s, when the publisher ends, then the plan is %s',
    async (_, projects, status) => {
      const { finished, service } = publishingOver(
        planOf({
          status: 'publishing',
          epicKey: 'ACME-0',
          projects,
          tickets: [PUBLISHED_TICKET],
          adrs: [ADR],
          domainTerms: [TERM],
        }),
      );

      expect(await service.finish(OWNER, 'plan-1')).toBe(status);
      expect(finished.map((outcome) => outcome.status)).toEqual([status]);
    },
  );
});

describe('Publish stores the repository it publishes on (Planning’s rule, read by the publisher’s session)', () => {
  test.each([
    [
      'no repository chosen, and one with a Documentation',
      planOf({ projects: [CHECKOUT, LENDING, PAYMENTS], adrs: [ADR] }),
      'p-lending',
    ],
    [
      'the repository chosen',
      planOf({ projects: [LENDING, PAYMENTS], adrs: [ADR], documentationProjectId: 'p-payments' }),
      'p-payments',
    ],
    [
      'tickets only, and no repository with a Documentation',
      planOf({ projects: [CHECKOUT] }),
      null,
    ],
  ])(
    'Given a plan with %s, when it is published, then the plan starts publishing on the repository resolved, before the publisher is queued',
    async (_, plan, documentationProjectId) => {
      const { started, enqueued, service } = publishingOver(plan);

      await service.start(OWNER, 'plan-1', ASKED);

      expect(started).toEqual([{ planId: 'plan-1', documentationProjectId }]);
      expect(enqueued).toEqual(['plan-1']);
    },
  );

  test('Given a plan refused at Publish, when it is published, then nothing is stored', async () => {
    const { started, service } = publishingOver(planOf({ projects: [CHECKOUT], adrs: [ADR] }));

    await expect(service.start(OWNER, 'plan-1', ASKED)).rejects.toMatchObject({
      code: 'DOCUMENTATION_PAGE_NOT_SET',
    });
    expect(started).toEqual([]);
  });
});

describe('What the publisher reads of a plan', () => {
  test('Given a plan publishing on the repository chosen, when the publisher reads it, then its documentation is that repository’s, and each ticket carries the planned label, its project’s and its site', async () => {
    const { service } = publishingOver(
      planOf({
        projects: [CHECKOUT, LENDING, PAYMENTS],
        adrs: [ADR],
        documentationProjectId: 'p-payments',
      }),
    );

    const payload = await service.payload(OWNER, 'plan-1');

    expect(payload.documentation).toEqual({
      projectName: 'payments',
      adrLocation: ADRS,
      domainLocation: DOMAIN,
    });
    expect(payload.tickets[0]).toMatchObject({
      labels: [PLANNED_LABEL, 'checkout'],
      siteUrl: 'https://acme.atlassian.net',
      ticketProjectKey: 'ACME',
    });
    expect(payload.plan.epic).toMatchObject({
      createNew: true,
      siteUrl: 'https://acme.atlassian.net',
    });
  });

  test('Given no repository chosen, when the publisher reads the plan, then its documentation is the first repository’s with one; with none, nothing', async () => {
    expect(
      (
        await publishingOver(planOf({ projects: [CHECKOUT, LENDING, PAYMENTS] })).service.payload(
          OWNER,
          'plan-1',
        )
      ).documentation,
    ).toEqual({ projectName: 'lending', adrLocation: ADRS, domainLocation: null });
    expect(
      (await publishingOver(planOf({ projects: [CHECKOUT] })).service.payload(OWNER, 'plan-1'))
        .documentation,
    ).toEqual({ projectName: null, adrLocation: null, domainLocation: null });
  });
});

describe('PlanMapper.toSummary: where a plan publishes', () => {
  const mapper = new PlanMapper(
    new ProjectMapper(new ScheduleUtils(), new TriageScheduleMapper()),
    new DocumentationUtils(),
    new OwnerUtils(),
    new OptionalUtils(),
    new PlanRulesUtils(),
  );
  const RUNS = {
    runs: { activeRun: null, planningCostUsd: 0, implementationCostUsd: 0 },
    openQuestions: 0,
    mergedTickets: 0,
    owner: OWNER_VIEW,
    reassignable: false,
  };

  test('Given a plan with the repository chosen, when it is shown, then it names it as chosen and as where it publishes', () => {
    expect(
      mapper.toSummary(
        planOf({ projects: [LENDING, PAYMENTS], documentationProjectId: 'p-payments' }),
        RUNS,
      ),
    ).toMatchObject({
      documentationProjectId: 'p-payments',
      publishesIn: { projectId: 'p-payments', projectName: 'payments' },
    });
  });

  test('Given none chosen, when it is shown, then it publishes on the first repository with a Documentation, or nowhere', () => {
    expect(
      mapper.toSummary(planOf({ projects: [CHECKOUT, LENDING, PAYMENTS] }), RUNS),
    ).toMatchObject({
      documentationProjectId: null,
      publishesIn: { projectId: 'p-lending', projectName: 'lending' },
    });
    expect(mapper.toSummary(planOf({ projects: [CHECKOUT] }), RUNS)).toMatchObject({
      publishesIn: null,
    });
  });

  test('Given a plan with open questions and merged tickets, when it is shown, then its summary counts both', () => {
    expect(
      mapper.toSummary(planOf({ projects: [CHECKOUT] }), {
        runs: RUNS.runs,
        openQuestions: 2,
        mergedTickets: 1,
        owner: RUNS.owner,
        reassignable: RUNS.reassignable,
      }),
    ).toMatchObject({ openQuestions: 2, tickets: { merged: 1 } });
  });

  test('Given a GROUP BY that found one plan of two, when its counts are mapped, then they follow the ids and the other has none', () => {
    expect(
      mapper.toOpenQuestionCounts(
        ['plan-a', 'plan-b'],
        [{ planId: 'plan-b', _count: { _all: 3 } }],
      ),
    ).toEqual([0, 3]);
  });
});

describe('PlanMapper.toSummary: what Publish leaves out', () => {
  const mapper = new PlanMapper(
    new ProjectMapper(new ScheduleUtils(), new TriageScheduleMapper()),
    new DocumentationUtils(),
    new OwnerUtils(),
    new OptionalUtils(),
    new PlanRulesUtils(),
  );
  const RUNS = {
    runs: { activeRun: null, planningCostUsd: 0, implementationCostUsd: 0 },
    openQuestions: 0,
    mergedTickets: 0,
    owner: OWNER_VIEW,
    reassignable: false,
  };

  test.each([
    ['no repository with a Documentation', [CHECKOUT], { adrs: 1, domainTerms: 1 }],
    ['a repository with only the ADRs’ index', [LENDING], { adrs: 0, domainTerms: 1 }],
    ['a repository with both pages', [PAYMENTS], { adrs: 0, domainTerms: 0 }],
  ])(
    'Given a plan with an ADR and a term not published, on %s, when it is shown, then it counts what has no page',
    (_, projects, documentationLeftOut) => {
      expect(
        mapper.toSummary(planOf({ projects, adrs: [ADR], domainTerms: [TERM] }), RUNS),
      ).toMatchObject({ documentationLeftOut });
    },
  );
});

describe('PlanMapper.toSummary: what the list counts (D122)', () => {
  const mapper = new PlanMapper(
    new ProjectMapper(new ScheduleUtils(), new TriageScheduleMapper()),
    new DocumentationUtils(),
    new OwnerUtils(),
    new OptionalUtils(),
    new PlanRulesUtils(),
  );
  const RUNS = {
    runs: { activeRun: null, planningCostUsd: 0, implementationCostUsd: 0 },
    openQuestions: 0,
    mergedTickets: 0,
    owner: OWNER_VIEW,
    reassignable: false,
  };
  const CHANGED_AT = new Date('2026-11-04T09:00:00Z');

  // A plan as the list reads it: of its drafts, only the columns counted.
  const plan = planOf();
  const listed: PlanSummaryRecord = {
    id: plan.id,
    owner: plan.owner,
    title: plan.title,
    status: plan.status,
    epicKey: plan.epicKey,
    createEpic: plan.createEpic,
    implementationRequestedAt: plan.implementationRequestedAt,
    documentationProjectId: plan.documentationProjectId,
    builderTicket: plan.builderTicket,
    createdAt: plan.createdAt,
    updatedAt: plan.updatedAt,
    projects: plan.projects,
    tickets: [
      { id: 't-1', ticketKey: 'PAY-1', changedAt: null },
      { id: 't-2', ticketKey: 'PAY-2', changedAt: CHANGED_AT },
      { id: 't-3', ticketKey: null, changedAt: null },
    ],
    adrs: [{ pageUrl: 'https://acme.atlassian.net/wiki/pages/1' }, { pageUrl: null }],
    domainTerms: [{ publishedAt: null }, { publishedAt: CHANGED_AT }, { publishedAt: null }],
  };

  test("Given a plan read with its drafts' short columns only, when it is shown, then its tickets, ADRs and terms are counted, published and changed apart", () => {
    expect(mapper.toSummary(listed, RUNS)).toMatchObject({
      tickets: { total: 3, published: 2, changed: 1 },
      adrs: { total: 2, published: 1 },
      domainTerms: { total: 3, published: 1 },
    });
    expect(mapper.toPlanTickets(listed)).toEqual({
      planId: 'plan-1',
      planTicketIds: ['t-1', 't-2', 't-3'],
    });
  });

  test('Given the owner and whether the viewer may reassign it, read for the list, when a plan is shown, then its summary carries both, after its own fields', () => {
    const summary = mapper.toSummary(listed, {
      runs: RUNS.runs,
      openQuestions: 0,
      mergedTickets: 0,
      owner: OWNER_VIEW,
      reassignable: true,
    });

    expect(summary).toMatchObject({ owner: OWNER_VIEW, reassignable: true });
    expect(Object.keys(summary).slice(-2)).toEqual(['owner', 'reassignable']);
  });
});

describe('PlanMapper.toDetailView and toPlannerPlan: a plan written whole', () => {
  const mapper = new PlanMapper(
    new ProjectMapper(new ScheduleUtils(), new TriageScheduleMapper()),
    new DocumentationUtils(),
    new OwnerUtils(),
    new OptionalUtils(),
    new PlanRulesUtils(),
  );
  const plan = planOf({
    projects: [LENDING],
    adrs: [ADR],
    domainTerms: [TERM],
    summary: 'Retry on a timeout',
  });
  const summary = mapper.toSummary(plan, {
    runs: { activeRun: null, planningCostUsd: 0.5, implementationCostUsd: 0 },
    openQuestions: 1,
    mergedTickets: 0,
    owner: OWNER_VIEW,
    reassignable: true,
  });

  test('Given its summary, read with its owner, when the dashboard reads the plan, then its page has every field of the summary, its drafts, its owner and whether the viewer may reassign it', () => {
    const detail = mapper.toDetailView(plan, {
      summary,
      messages: [],
      questions: [],
      ticketDrafts: [],
    });

    expect(detail).toMatchObject(summary);
    expect(detail).toMatchObject({
      summary: 'Retry on a timeout',
      publishedAt: null,
      adrDrafts: [{ id: 'adr-1', title: 'Retry with backoff' }],
      domainTermDrafts: [{ id: 'term-1', term: 'Retry' }],
      owner: OWNER_VIEW,
      reassignable: true,
    });
  });

  test('Given a plan, when its planner reads it, then it has its drafts and repositories, and neither its owner nor whether anyone may reassign it', () => {
    const read = mapper.toPlannerPlan(plan, { questions: [], ticketDrafts: [] });

    expect(read).toEqual({
      title: 'Checkout retries',
      summary: 'Retry on a timeout',
      status: 'draft',
      epicKey: null,
      createEpic: true,
      repositories: [summary.repositories[0]],
      ticketDrafts: [],
      adrDrafts: [mapper.toAdrView(ADR)],
      questions: [],
      domainTermDrafts: [mapper.toDomainTermView(TERM)],
    });
  });
});

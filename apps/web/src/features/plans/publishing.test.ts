import { describe, expect, test } from 'vitest';
import { planAdr, planDetail, planQuestion, planTerm, planTicket } from '@/mocks/fixtures/plans';
import {
  canPublish,
  changedCountOf,
  failedCountOf,
  footActionOf,
  implementHintOf,
  implementLabelOf,
  isImplementable,
  publishBodyOf,
  publishConfirmLabelOf,
  publishDescriptionOf,
  publishLabelOf,
  publishNoteOf,
  publishTitleOf,
  unpublishedCountOf,
} from './publishing';

// What Publish and Implement offer: what is left to publish and what is changed; `canPublish`; the
// drafts with no page the documentation leaves out (D135); the button's word; the foot of the
// detail pane — Publish, then Implement, disabled while a question is open (D146), the drafts the
// publisher could not write —; the question, each count with its singular; Implement disabled until
// a ticket is published, then starting the ready tickets once requested.
const published = planTicket({ id: 'ticket-published', ticketKey: 'PAYX-1501' });
const changed = planTicket({
  id: 'ticket-changed',
  ticketKey: 'PAYX-1502',
  changedAt: '2026-10-01T09:00:00.000Z',
});
const draft = planTicket({ id: 'ticket-draft' });

describe('what is left to publish', () => {
  test('Given drafts of every kind, when they are counted, then a ticket without key, an ADR without page and a term not published are unpublished', () => {
    const plan = planDetail({
      ticketDrafts: [published, changed, draft],
      adrDrafts: [
        planAdr(),
        planAdr({
          id: 'adr-published',
          pageUrl: 'https://acme.atlassian.net/wiki/spaces/PAY/pages/4239600001',
        }),
      ],
      domainTermDrafts: [
        planTerm(),
        planTerm({ id: 'term-published', publishedAt: '2026-09-30T10:00:00.000Z' }),
      ],
    });

    expect(unpublishedCountOf(plan)).toBe(3);
    expect(changedCountOf(plan)).toBe(1);
  });

  test('Given a ticket changed but never published, when the changed tickets are counted, then it is not one', () => {
    expect(
      changedCountOf(
        planDetail({ ticketDrafts: [planTicket({ changedAt: '2026-10-01T09:00:00.000Z' })] }),
      ),
    ).toBe(0);
  });
});

describe('canPublish', () => {
  test('Given a draft ticket and nothing active, when Publish is offered, then it is enabled', () => {
    expect(canPublish(planDetail({ ticketDrafts: [draft] }))).toBe(true);
  });

  // A planner turn queued, waiting for the machine.
  const turn = {
    id: 'run-turn-2',
    actorType: 'planner',
    status: 'queued',
    blockedReason: null,
    startedAt: null,
  } as const;

  test.each([
    {
      plan: 'no ticket',
      facts: planDetail({ ticketDrafts: [], adrDrafts: [planAdr()] }),
      note: 'plan.publish.note.noTicket',
    },
    {
      plan: 'a question open',
      facts: planDetail({ ticketDrafts: [draft], questions: [planQuestion()] }),
      note: 'plan.publish.note.questions',
    },
    {
      plan: 'nothing left to publish',
      facts: planDetail({ ticketDrafts: [published] }),
      note: 'plan.publish.note.nothingNew',
    },
    {
      plan: 'a turn queued',
      facts: planDetail({ ticketDrafts: [draft], activeRun: turn }),
      note: 'plan.publish.note.sessionActive',
    },
    {
      plan: 'the plan publishing',
      facts: planDetail({ ticketDrafts: [draft], status: 'publishing' }),
      note: 'plan.publish.note.publishing',
    },
  ])(
    'Given $plan, when Publish is offered, then it is disabled and the line under it says why: $note',
    ({ facts, note }) => {
      expect([canPublish(facts), publishNoteOf(facts)]).toEqual([false, note]);
    },
  );
});

describe('what Publish leaves out, the documentation having no page for it', () => {
  const leftOut = planDetail({
    ticketDrafts: [published],
    adrDrafts: [planAdr()],
    domainTermDrafts: [planTerm()],
    documentationLeftOut: { adrs: 1, domainTerms: 1 },
  });

  test('Given an ADR and a term with no page and every ticket published, when Publish is offered, then nothing is left to publish', () => {
    expect(unpublishedCountOf(leftOut)).toBe(0);
    expect(canPublish(leftOut)).toBe(false);
  });

  test('Given a draft ticket and a term with no page, when the question is asked, then it counts the ticket, names the term as left out and publishes without it', () => {
    const plan = planDetail({
      ticketDrafts: [draft],
      adrDrafts: [],
      domainTermDrafts: [planTerm()],
      documentationLeftOut: { adrs: 0, domainTerms: 1 },
    });

    expect(publishTitleOf(plan)).toBe('Publish 1 draft?');
    expect(publishDescriptionOf(plan)).toContain('1 ADR or domain term will not be published');
    expect(publishConfirmLabelOf(plan)).toBe('plan.publish.confirm.withoutDocumentation');
    expect(publishBodyOf(plan)).toEqual({ withoutDocumentation: true });
  });

  test('Given nothing left out, when the question is asked, then it publishes everything, the documentation included', () => {
    const plan = planDetail({ ticketDrafts: [draft] });

    expect(publishConfirmLabelOf(plan)).toBe('plan.publish.confirm.complete');
    expect(publishBodyOf(plan)).toEqual({ withoutDocumentation: false });
  });
});

describe('publishLabelOf', () => {
  test('Given a partly published plan, a plan with only changes left, and one with drafts, when Publish is named, then it says again, changes, publish', () => {
    expect([
      publishLabelOf(planDetail({ status: 'publish_failed', ticketDrafts: [changed] })),
      publishLabelOf(planDetail({ status: 'published', ticketDrafts: [published, changed] })),
      publishLabelOf(planDetail({ ticketDrafts: [published, draft] })),
    ]).toEqual(['Publish again', 'Publish changes', 'Publish 1 ticket']);
  });

  test('Given drafts of each kind, when Publish is named, then it counts what it writes, by kind', () => {
    expect(
      publishLabelOf(
        planDetail({
          ticketDrafts: [draft, planTicket({ id: 'ticket-draft-2' })],
          adrDrafts: [planAdr()],
          domainTermDrafts: [planTerm()],
        }),
      ),
    ).toBe('Publish 2 tickets, 1 ADR and 1 term');
  });
});

describe('the foot of the detail pane', () => {
  test('Given drafts to publish, then every draft published, when the foot is chosen, then Publish, then Implement', () => {
    expect([
      footActionOf(planDetail({ ticketDrafts: [published, draft] })),
      footActionOf(planDetail({ status: 'published', ticketDrafts: [published] })),
      footActionOf(planDetail({ ticketDrafts: [draft] })),
    ]).toEqual(['publish', 'implement', 'publish']);
  });

  test('Given a question open, when Publish is offered, then it is disabled and says to answer first; with none, that nothing leaves before it (D146)', () => {
    const asking = planDetail({ ticketDrafts: [draft], questions: [planQuestion()] });
    expect([canPublish(asking), publishNoteOf(asking)]).toEqual([
      false,
      'plan.publish.note.questions',
    ]);
    expect(publishNoteOf(planDetail())).toBe('plan.publish.note.nothingLeaves');
  });

  test('Given a ticket and a term the publisher could not write, when the foot counts them, then two', () => {
    expect(
      failedCountOf(
        planDetail({
          ticketDrafts: [planTicket({ publishError: 'No project PAYX' }), published],
          domainTermDrafts: [planTerm({ publishError: 'No page' })],
        }),
      ),
    ).toBe(2);
  });
});

describe('publishTitleOf', () => {
  test('Given one draft and one changed ticket, when the question is asked, then each count has its singular noun', () => {
    expect(publishTitleOf(planDetail({ ticketDrafts: [draft, changed] }))).toBe(
      'Publish 1 draft and 1 changed ticket?',
    );
  });

  test('Given drafts only, changes only, or nothing, when the question is asked, then it names only what there is', () => {
    expect([
      publishTitleOf(planDetail({ ticketDrafts: [draft], adrDrafts: [planAdr()] })),
      publishTitleOf(
        planDetail({ ticketDrafts: [changed, { ...changed, id: 'ticket-changed-2' }] }),
      ),
      publishTitleOf(planDetail({ ticketDrafts: [published] })),
    ]).toEqual(['Publish 2 drafts?', 'Publish 2 changed tickets?', 'Publish the plan?']);
  });
});

describe('Implement', () => {
  test('Given no ticket on Jira, when Implement is offered, then it is disabled and says to publish first', () => {
    const plan = planDetail({ ticketDrafts: [draft] });

    expect(isImplementable(plan)).toBe(false);
    expect(implementHintOf(plan)).toBe('plan.implement.hint.unpublished');
    expect(implementLabelOf(plan)).toBe('plan.implement.action.notRequested');
  });

  test('Given a published ticket, before and after implementation is requested, when Implement is offered, then it starts the ready tickets once requested', () => {
    const before = planDetail({ ticketDrafts: [published] });
    const after = planDetail({
      ticketDrafts: [published],
      implementationRequestedAt: '2026-10-01T10:00:00.000Z',
    });

    expect([implementLabelOf(before), implementHintOf(before)]).toEqual([
      'plan.implement.action.notRequested',
      'plan.implement.hint.notRequested',
    ]);
    expect([implementLabelOf(after), implementHintOf(after)]).toEqual([
      'plan.implement.action.requested',
      'plan.implement.hint.requested',
    ]);
  });
});

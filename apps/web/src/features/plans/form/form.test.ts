import { describe, expect, test } from 'vitest';
import { adrBody, adrFormOf, parseAdrForm, TAG_COUNT, tagsOf } from './adr-draft';
import { parseTermForm, termFilled } from './domain-term';
import { epicChoiceOf, NO_EPIC, type EpicChoice } from './epic';
import { parseMessage } from './message';
import {
  canStartPlan,
  EMPTY_NEW_PLAN,
  NEW_PLAN_ISSUES,
  newPlanLeaveAsks,
  parseNewPlan,
  startWordOf,
  type NewPlanValues,
} from './new-plan';
import { addRepositoryBody, planBody, removeRepositoryBody, withPlanEdits } from './plan-settings';
import {
  parseTicketForm,
  priorityOf,
  ticketBody,
  ticketFormOf,
  ticketTypeOf,
  withTicketEdits,
} from './ticket-draft';
import { CHECKOUT, INSTALMENTS, planAdr, planDetail, planTicket } from '@/mocks/fixtures/plans';

// The forms of Planning, from what the member typed to the body sent: a new plan, its epic, the
// Details tab's form, a message to the planner, a ticket draft, an ADR draft and a domain term —
// what each sends, and what the contract's schema refuses before anything is sent.

// A repository of the member's that no plan of the fixtures has.
const PAYMENTS_ID = 'project-payments';

const EXISTING_EPIC = { mode: 'existing', key: 'PAYX-1300', summary: 'Refunds' } as const;

// A new plan with a title, a repository and a brief, and the epic given.
const newPlanWith = (epic: EpicChoice): NewPlanValues => ({
  title: '  Show the refund status at checkout ',
  epic,
  projectIds: [CHECKOUT.id],
  documentationProjectId: '',
  brief: ' The customer cannot see whether a refund was issued. ',
});

const NEW_PLAN = newPlanWith(NO_EPIC);

describe('a new plan', () => {
  test('Given no epic, when the body is built, then neither a key nor a new epic is sent, and the schema trims the text', () => {
    expect(parseNewPlan(NEW_PLAN)).toEqual({
      ok: true,
      body: {
        title: 'Show the refund status at checkout',
        projectIds: [CHECKOUT.id],
        epicKey: null,
        createEpic: false,
        documentationProjectId: null,
        brief: 'The customer cannot see whether a refund was issued.',
      },
    });
  });

  test('Given a new epic or an open epic chosen, when the body is built, then a new one is asked for, or the key is sent', () => {
    expect(parseNewPlan(newPlanWith({ mode: 'new', key: '', summary: '' }))).toMatchObject({
      ok: true,
      body: { epicKey: null, createEpic: true },
    });
    expect(parseNewPlan(newPlanWith(EXISTING_EPIC))).toMatchObject({
      ok: true,
      body: { epicKey: 'PAYX-1300', createEpic: false },
    });
  });

  test('Given a title of spaces, no repository and a blank brief, when it is checked, then the schema names every field, in its order', () => {
    const result = parseNewPlan({
      title: '   ',
      epic: NO_EPIC,
      projectIds: [],
      documentationProjectId: '',
      brief: '  ',
    });

    expect(result.ok).toBe(false);
    expect(result.ok ? [] : Array.from(result.invalid)).toEqual(['title', 'projectIds', 'brief']);
  });

  test("Given the title's issue, when its sentence is written, then it states the contract's bounds", () => {
    expect(NEW_PLAN_ISSUES.title.values).toEqual({ min: 3, max: 150 });
  });

  test('Given something typed or chosen, when the member would leave, then it asks before the start is sent and after it is refused, never while on its way nor once made; an empty form never asks', () => {
    expect(newPlanLeaveAsks(NEW_PLAN, 'idle')).toBe(true);
    expect(newPlanLeaveAsks(NEW_PLAN, 'error')).toBe(true);
    expect(newPlanLeaveAsks(NEW_PLAN, 'pending')).toBe(false);
    expect(newPlanLeaveAsks(NEW_PLAN, 'success')).toBe(false);
    expect(newPlanLeaveAsks(EMPTY_NEW_PLAN, 'idle')).toBe(false);
    const ticked: NewPlanValues = {
      title: '',
      epic: NO_EPIC,
      projectIds: [CHECKOUT.id],
      documentationProjectId: '',
      brief: '',
    };
    expect(newPlanLeaveAsks(ticked, 'idle')).toBe(true);
  });

  test('Given no repository, then one, and a start on its way, when Start planning is drawn, then it waits for a repository, and says Starting… while it goes', () => {
    expect([canStartPlan(EMPTY_NEW_PLAN), canStartPlan(NEW_PLAN)]).toEqual([false, true]);
    expect([startWordOf(false), startWordOf(true)]).toEqual(['newPlan.start', 'newPlan.starting']);
  });
});

describe('the epic of a plan', () => {
  test('Given a key, a new epic asked for, and neither, when the field shows them, then an open epic, New epic, No epic', () => {
    expect([
      epicChoiceOf({ epicKey: 'PAYX-1300', createEpic: false }).mode,
      epicChoiceOf({ epicKey: null, createEpic: true }).mode,
      epicChoiceOf({ epicKey: null, createEpic: false }).mode,
    ]).toEqual(['existing', 'new', 'none']);
  });
});

describe('the plan’s form on the Details tab', () => {
  const plan = planDetail({
    summary: 'The refund status, read from the instalments API.',
    repositories: [CHECKOUT],
  });

  test('Given an untouched field, when the form is read, then it follows the plan; an edited one keeps what was typed', () => {
    expect(withPlanEdits(plan, { title: 'Refund status at checkout' })).toEqual({
      title: 'Refund status at checkout',
      summary: 'The refund status, read from the instalments API.',
      epic: { mode: 'new', key: '', summary: '' },
      projectIds: [CHECKOUT.id],
      documentationProjectId: '',
    });
  });

  test('Given the planner added instalments while the form is open, when the plan is read again, then the form’s repositories follow it', () => {
    const values = withPlanEdits(planDetail({ repositories: [CHECKOUT, INSTALMENTS] }), {
      title: 'Refunds',
    });

    expect(values.projectIds).toEqual([CHECKOUT.id, INSTALMENTS.id]);
    expect(planBody(values, true)).not.toHaveProperty('addProjectIds');
  });

  test('Given a repository added, and one taken out, when each is sent at once, then only that change is', () => {
    expect([addRepositoryBody(PAYMENTS_ID), removeRepositoryBody(CHECKOUT.id)]).toEqual([
      { addProjectIds: [PAYMENTS_ID] },
      { removeProjectIds: [CHECKOUT.id] },
    ]);
  });

  test('Given no epic chosen while no ticket is published, when the body is built, then the plan has none and an emptied summary is none', () => {
    expect(
      planBody(
        {
          title: 'Refunds',
          summary: '',
          epic: NO_EPIC,
          projectIds: [CHECKOUT.id, INSTALMENTS.id],
          documentationProjectId: INSTALMENTS.id,
        },
        false,
      ),
    ).toEqual({
      title: 'Refunds',
      summary: null,
      documentationProjectId: INSTALMENTS.id,
      epicKey: null,
      createEpic: false,
    });
  });

  test('Given a locked epic, when the body is built, then neither the key nor createEpic is sent', () => {
    expect(
      planBody(
        {
          title: 'Refunds',
          summary: 'x',
          epic: EXISTING_EPIC,
          projectIds: [CHECKOUT.id],
          documentationProjectId: INSTALMENTS.id,
        },
        true,
      ),
    ).toEqual({
      title: 'Refunds',
      summary: 'x',
      // The repository chosen is no longer in the plan: none is sent.
      documentationProjectId: null,
    });
  });
});

describe('a message to the planner', () => {
  const ANSWER = { questionId: 'question-channel', answer: 'The channel T3 already uses' };

  test('Given a blank message and no answer, when it is sent, then there is nothing to send; otherwise it is trimmed', () => {
    expect(parseMessage({ draft: ' \n ', answers: [] })).toBeNull();
    expect(
      parseMessage({ draft: '  Keep the badge grey for a declined refund.\n', answers: [] }),
    ).toEqual({
      ok: true,
      body: { content: 'Keep the badge grey for a declined refund.', answers: [] },
    });
  });

  test('Given answers and no text, when it is sent, then it carries the answers and no content', () => {
    expect(parseMessage({ draft: '  ', answers: [ANSWER] })).toEqual({
      ok: true,
      body: { answers: [ANSWER] },
    });
  });

  test('Given a message longer than the contract takes, when it is checked, then the content is refused', () => {
    const result = parseMessage({ draft: 'a'.repeat(20_001), answers: [] });
    expect(result?.ok === false && Array.from(result.invalid)).toEqual(['content']);
  });
});

describe('a ticket draft', () => {
  const plan = planDetail({ repositories: [INSTALMENTS, CHECKOUT] });

  test('Given a new ticket, when its form opens, then it is a task of 3 points in the first repository, Medium, with the sections of a description', () => {
    expect(ticketFormOf(plan, undefined)).toEqual({
      projectId: INSTALMENTS.id,
      type: 'task',
      title: '',
      impactedService: '',
      storyPoints: '3',
      priority: 'Medium',
      description: '## Context\n\n## Changes\n\n## Validation\n\n## Tests\n',
      blockedBy: [],
      position: '',
    });
  });

  test('Given an empty order, when the body is built, then no position is sent: the ticket goes last; the blockers are always sent', () => {
    const values = withTicketEdits(plan, undefined, {
      title: 'show the refund badge',
      impactedService: 'checkout-web',
    });

    expect(ticketBody(values)).not.toHaveProperty('position');
    expect(ticketBody(values).blockedBy).toEqual([]);
  });

  test('Given an edited ticket, when the body is built, then the whole draft is sent, its points and its order as numbers', () => {
    const ticket = planTicket({ position: 2, blockedBy: ['ticket-1'] });

    expect(parseTicketForm(withTicketEdits(plan, ticket, { storyPoints: '5' }))).toEqual({
      ok: true,
      body: {
        projectId: CHECKOUT.id,
        type: 'story',
        title: 'show the refund status on the order summary',
        impactedService: 'checkout-web',
        storyPoints: 5,
        priority: 'Medium',
        description: ticket.description,
        blockedBy: ['ticket-1'],
        position: 2,
      },
    });
  });

  test('Given a title too short, no impacted service and an order of 0, when the ticket is checked, then those three are refused', () => {
    const result = parseTicketForm(
      withTicketEdits(plan, undefined, { title: 'ab', position: '0' }),
    );
    expect(result.ok ? [] : Array.from(result.invalid)).toEqual([
      'title',
      'impactedService',
      'position',
    ]);
  });
});

describe('an ADR draft', () => {
  test('Given tags typed with spaces and an empty one, when they are read, then each is trimmed and the empty one dropped', () => {
    expect(tagsOf(' refund, data-model ,, ')).toEqual(['refund', 'data-model']);
  });

  test('Given an ADR, when its form opens, then its tags are written with commas; a new one starts with the sections of an ADR', () => {
    expect(adrFormOf(planAdr()).tags).toBe('refund, data-model');
    expect(adrFormOf(undefined).body.startsWith('## Context\n\n## Decisions')).toBe(true);
  });

  test('Given one tag, or a tag in capitals, when the ADR is checked, then the tags are refused; the bounds are the contract’s', () => {
    expect(TAG_COUNT).toEqual({ min: 2, max: 5 });
    const one = parseAdrForm({ title: 'Read the refund status', tags: 'refund', body: 'x' });
    const capitals = parseAdrForm({
      title: 'Read the refund status',
      tags: 'Refund, data model',
      body: 'x',
    });
    expect([
      one.ok ? [] : Array.from(one.invalid),
      capitals.ok ? [] : Array.from(capitals.invalid),
    ]).toEqual([['tags'], ['tags']]);
    expect(adrBody({ title: 'a', tags: 'refund,data-model', body: 'b' }).tags).toEqual([
      'refund',
      'data-model',
    ]);
  });
});

describe('a domain term', () => {
  test('Given a term without a definition, when Add term is offered, then it waits for both', () => {
    expect([
      termFilled({ term: 'Refund status', definition: '' }),
      termFilled({ term: 'Refund status', definition: 'Where a refund is.' }),
    ]).toEqual([false, true]);
  });

  test('Given a definition of spaces, when the term is checked, then the definition is refused', () => {
    const result = parseTermForm({ term: 'Refund status', definition: '   ' });
    expect(result.ok ? [] : Array.from(result.invalid)).toEqual(['definition']);
  });
});

describe('the selects of a ticket draft', () => {
  test('Given a value the contract offers, when it is chosen, then it is taken; one it does not offer keeps the current one, never a throw', () => {
    expect([ticketTypeOf('bug', 'task'), ticketTypeOf('epic', 'task')]).toEqual(['bug', 'task']);
    expect([priorityOf('High', 'Medium'), priorityOf('Urgent', 'Medium')]).toEqual([
      'High',
      'Medium',
    ]);
  });
});

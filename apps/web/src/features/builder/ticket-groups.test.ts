import { describe, expect, test } from 'vitest';
import { builderTicket, steps } from '@/mocks/fixtures/builder';
import {
  inGroupOrder,
  progressOf,
  actingStepOf,
  firstTicketOf,
  groupHeadingOf,
  needingIdsOf,
  needsYou,
  needsYouSentenceOf,
  rowStepOf,
  ticketGlyphOf,
  ticketGroupsOf,
  visibleRowsOf,
} from './ticket-groups';

// Proves the groups of the Builder tickets: Needs you, Working and Waiting on others in that
// order, no empty one, the done ones together; what is announced when a ticket comes to need the
// member; the first ticket `/builder` opens on; a row's glyph and Step; the rows a closed group
// shows; and Work's row, where a ticket is (`progressOf`) and the groups' order.
const RUNNING = builderTicket({ id: 'bt-1', key: 'PAYX-1' });
const QA = builderTicket({
  id: 'bt-2',
  key: 'PAYX-2',
  currentStep: 'qa',
  steps: steps({
    plan: 'done',
    publish: 'skipped',
    resolve: 'done',
    pull_request: 'done',
    ci: 'done',
    qa: 'needs_you',
  }),
});
const RED = builderTicket({
  id: 'bt-3',
  key: 'PAYX-3',
  currentStep: 'resolve',
  steps: steps({ plan: 'done', publish: 'done', resolve: 'failed' }),
});
// Its pull request open, on the reviewers: nobody works on it, and it asks nothing of the member.
const IN_REVIEW = builderTicket({
  id: 'bt-5',
  key: 'PAYX-5',
  currentStep: 'pull_request',
  steps: steps({ plan: 'done', publish: 'skipped', resolve: 'done', pull_request: 'waiting' }),
});

describe('ticketGroupsOf', () => {
  test('Given active tickets, when grouped, then those whose Step needs the member or failed come first, then those a session works on, then those waiting on others, each group in the order of the API', () => {
    const groups = ticketGroupsOf('active', [IN_REVIEW, RUNNING, QA, RED]);
    expect(groups.map((group) => [group.group, group.tickets.map((ticket) => ticket.key)])).toEqual(
      [
        ['needsYou', ['PAYX-2', 'PAYX-3']],
        ['working', ['PAYX-1']],
        ['waitingOnOthers', ['PAYX-5']],
      ],
    );
  });

  test('Given a pull request open and QA waiting for the member, when grouped, then the ticket needs them, though the Step it is at is Pull request', () => {
    const qaWhileOpen = builderTicket({
      key: 'PAYX-4',
      currentStep: 'pull_request',
      steps: steps({ resolve: 'done', pull_request: 'waiting', ci: 'done', qa: 'needs_you' }),
    });

    expect(needsYou(qaWhileOpen)).toBe(true);
    expect(actingStepOf(qaWhileOpen)?.step).toBe('qa');
  });

  test('Given a ticket whose planner session and one whose resolver session wait to start, when grouped, then both wait on others — neither Working nor Needs you —, their row saying Queued (D219)', () => {
    const planning = builderTicket({
      id: 'bt-6',
      key: 'PAYX-6',
      steps: steps({ plan: 'queued' }, 'Your machine is offline: open Tillerly Desktop on it'),
    });
    const resolving = builderTicket({
      id: 'bt-7',
      key: 'PAYX-7',
      currentStep: 'resolve',
      steps: steps({ plan: 'skipped', publish: 'skipped', resolve: 'queued' }),
    });

    expect(
      ticketGroupsOf('active', [planning, resolving]).map((group) => [
        group.group,
        group.tickets.map((ticket) => ticket.key),
      ]),
    ).toEqual([['waitingOnOthers', ['PAYX-6', 'PAYX-7']]]);
    expect(progressOf(resolving)).toBe('Resolve · Queued');
  });

  test('Given no active ticket that needs the member, when grouped, then no empty group is shown', () => {
    expect(ticketGroupsOf('active', [RUNNING]).map((group) => group.group)).toEqual(['working']);
  });

  test('Given done tickets, when grouped, then they are one group, a QA left waiting asking nothing', () => {
    const merged = builderTicket({
      id: QA.id,
      key: QA.key,
      currentStep: QA.currentStep,
      steps: QA.steps,
      status: 'done',
    });
    expect(needsYou(merged)).toBe(false);
    expect(ticketGroupsOf('done', [merged]).map((group) => group.group)).toEqual(['all']);
  });
});

describe('needsYouSentenceOf', () => {
  test('Given a ticket that came to need the member since the last read, when said, then it names the ticket and its Step', () => {
    expect(needsYouSentenceOf({ seenIds: needingIdsOf([RED]), list: [RED, QA] })).toBe(
      'PAYX-2 needs you: QA',
    );
  });

  test('Given several that came to need the member, when said, then it says how many', () => {
    expect(needsYouSentenceOf({ seenIds: '', list: [QA, RED, RUNNING] })).toBe(
      '2 Builder tickets need you',
    );
  });

  test('Given none new, as when one stopped needing the member, when said, then nothing is said', () => {
    expect(needsYouSentenceOf({ seenIds: needingIdsOf([QA, RED]), list: [QA, RUNNING] })).toBe('');
  });
});

describe('firstTicketOf', () => {
  test('Given tickets of every group, when the Builder opens, then it opens on the first that needs the member', () => {
    expect(firstTicketOf([IN_REVIEW, RUNNING, QA])?.key).toBe('PAYX-2');
  });

  test('Given none that needs the member, when the Builder opens, then it opens on the first of the list in the order of its groups', () => {
    expect(firstTicketOf([IN_REVIEW, RUNNING])?.key).toBe('PAYX-1');
  });

  test('Given no active ticket, when the Builder opens, then there is none to open', () => {
    expect(firstTicketOf([])).toBeNull();
  });
});

describe('ticketGlyphOf and rowStepOf', () => {
  test('Given a ticket of each group, when its row is drawn, then its glyph says who has it, and a failed Step is the red square (D139)', () => {
    expect([
      ticketGlyphOf('needsYou', QA),
      ticketGlyphOf('needsYou', RED),
      ticketGlyphOf('working', RUNNING),
      ticketGlyphOf('waitingOnOthers', IN_REVIEW),
      ticketGlyphOf('all', builderTicket({ status: 'done', currentStep: null })),
      ticketGlyphOf('all', builderTicket({ status: 'declined', currentStep: null })),
    ]).toEqual(['needs-you', 'failed', 'running', 'waiting', 'done', 'unset']);
  });

  test('Given a ticket at work and one whose flow ended, when its row says where it is, then it names the Step that waits, else how it ended', () => {
    expect(rowStepOf(QA)).toBe('steps.qa');
    expect(rowStepOf(builderTicket({ status: 'done', currentStep: null }))).toBe('status.done');
  });

  test('Given a group of the active tickets and the one of the done, when headed, then by the group, else by the status', () => {
    expect(groupHeadingOf('waitingOnOthers', 'active')).toBe('list.groups.waitingOnOthers');
    expect(groupHeadingOf('all', 'declined')).toBe('status.declined');
  });
});

describe('visibleRowsOf', () => {
  const twelve = Array.from({ length: 12 }, (_, index) =>
    builderTicket({ id: `bt-${index}`, key: `PAYX-${index}` }),
  );

  test('Given a group of twelve, when it is closed, then it shows three and says nine more', () => {
    const { rows, more } = visibleRowsOf({ tickets: twelve, open: false, selectedId: null });

    expect(rows.map((ticket) => ticket.key)).toEqual(['PAYX-0', 'PAYX-1', 'PAYX-2']);
    expect(more).toBe(9);
  });

  test('Given the ticket shown on the page past the first three, when the group is closed, then it stays in sight after them', () => {
    const { rows, more } = visibleRowsOf({ tickets: twelve, open: false, selectedId: 'bt-7' });

    expect(rows.map((ticket) => ticket.key)).toEqual(['PAYX-0', 'PAYX-1', 'PAYX-2', 'PAYX-7']);
    expect(more).toBe(8);
  });

  test('Given the group opened, when it is drawn, then every row is shown', () => {
    expect(visibleRowsOf({ tickets: twelve, open: true, selectedId: null })).toEqual({
      rows: twelve,
      more: 0,
    });
  });
});

describe('progressOf and inGroupOrder', () => {
  test('Given a ticket whose Step waits for the member, when its row says where it is, then it names that Step in its state', () => {
    const atReview = builderTicket({
      currentStep: 'pull_request',
      steps: steps({
        plan: 'done',
        publish: 'skipped',
        resolve: 'done',
        pull_request: 'needs_you',
      }),
    });

    expect(progressOf(atReview)).toBe('Pull request · Needs you');
  });

  test('Given a red build while its pull request is open, when its row says where it is, then it names CI failed', () => {
    const red = builderTicket({
      currentStep: 'pull_request',
      steps: steps({
        plan: 'done',
        publish: 'skipped',
        resolve: 'done',
        pull_request: 'waiting',
        ci: 'failed',
      }),
    });

    expect(progressOf(red)).toBe('CI · Failed');
  });

  test('Given a merged ticket, when its row says where it is, then it says how its flow ended', () => {
    expect(progressOf(builderTicket({ status: 'done', currentStep: null }))).toBe('Done');
  });

  test('Given active tickets in any order, when they are put in the groups’ order, then what needs the member comes first', () => {
    const working = builderTicket({ id: 'bt-working' });
    const needing = builderTicket({ id: 'bt-needing', steps: steps({ plan: 'needs_you' }) });

    expect(inGroupOrder([working, needing]).map((ticket) => ticket.id)).toEqual([
      'bt-needing',
      'bt-working',
    ]);
  });
});

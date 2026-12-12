import { describe, expect, test } from 'vitest';
import { implementationBadgeOf, ticketStartOf } from './implementation';
import { planTicket } from '@/mocks/fixtures/plans';

// What a planned ticket offers and shows: Start now for a ticket waiting, ready or not requested,
// Start again for one whose session did not claim it or whose Builder ticket was cancelled (D80),
// none in a session, once claimed, without a key or on a colleague's plan (`ticketStartOf`); its
// badge — waiting naming its blockers, running and spinning, a claimed ticket in Delivery's words
// (`implementationBadgeOf`).
const onJira = (state: Parameters<typeof implementationBadgeOf>[0]['state']) =>
  planTicket({
    ticketKey: 'PAYX-1502',
    implementation: {
      state,
      waitingFor: [],
      runId: null,
      pullRequestId: null,
      pullRequestUrl: null,
    },
  });

describe('ticketStartOf', () => {
  test('Given a published ticket waiting, ready or not requested, when it is offered a start, then Start now, with its key for the toast', () => {
    expect(
      ['waiting', 'ready', 'not_requested'].map((state) =>
        ticketStartOf(onJira(state as 'waiting'), true),
      ),
    ).toEqual([
      { label: 'tickets.start.now', key: 'PAYX-1502' },
      { label: 'tickets.start.now', key: 'PAYX-1502' },
      { label: 'tickets.start.now', key: 'PAYX-1502' },
    ]);
  });

  test('Given a ticket whose session did not claim it, or whose Builder ticket was cancelled (D80), when it is offered a start, then Start again', () => {
    expect([
      ticketStartOf(onJira('failed'), true),
      ticketStartOf(onJira('cancelled'), true),
    ]).toEqual([
      { label: 'tickets.start.again', key: 'PAYX-1502' },
      { label: 'tickets.start.again', key: 'PAYX-1502' },
    ]);
  });

  test('Given a ticket in a session, claimed by a resolver, or not on Jira, when it is offered a start, then there is none', () => {
    expect([
      ticketStartOf(onJira('queued'), true),
      ticketStartOf(onJira('running'), true),
      ticketStartOf(onJira('pr_open'), true),
      ticketStartOf(
        planTicket({
          implementation: {
            state: 'ready',
            waitingFor: [],
            runId: null,
            pullRequestId: null,
            pullRequestUrl: null,
          },
        }),
        true,
      ),
    ]).toEqual([null, null, null, null]);
  });
});

describe('implementationBadgeOf', () => {
  test('Given a ticket waiting for two blockers, when it is badged, then it needs the member and names them', () => {
    expect(implementationBadgeOf({ state: 'waiting', waitingFor: ['PAYX-1501', 'T2'] })).toEqual({
      tone: 'needs-you',
      label: 'plans:implementation.waiting',
      live: false,
      values: { keys: 'PAYX-1501, T2' },
    });
  });

  test('Given a resolver session running on it, when it is badged, then it is in progress and spins', () => {
    expect(implementationBadgeOf({ state: 'running', waitingFor: [] })).toMatchObject({
      tone: 'accent',
      label: 'plans:implementation.running',
      live: true,
    });
  });

  test("Given a claimed ticket, when it is badged, then it has Delivery's words, and merged is done and fine", () => {
    expect(implementationBadgeOf({ state: 'pr_open', waitingFor: [] })).toMatchObject({
      tone: 'ok',
      label: 'delivery:ticketStatus.pr_open',
    });
    expect(implementationBadgeOf({ state: 'merged', waitingFor: [] })).toMatchObject({
      tone: 'ok',
      label: 'delivery:ticketStatus.merged',
    });
    expect(implementationBadgeOf({ state: 'declined', waitingFor: [] })).toMatchObject({
      tone: 'neutral',
      label: 'delivery:ticketStatus.declined',
    });
  });
});

describe("ticketStartOf, on a colleague's plan", () => {
  test('Given a published ticket of a colleague, when its start is read, then none is offered', () => {
    expect(ticketStartOf(onJira('failed'), false)).toBeNull();
  });
});

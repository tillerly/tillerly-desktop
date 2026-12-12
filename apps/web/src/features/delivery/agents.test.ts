import { describe, expect, test } from 'vitest';
import { ACTORS, actorView, humanAction } from '@/mocks/fixtures/delivery';
import { sessionView } from '@/mocks/fixtures/runs';
import { agentLineOf, agentRowsOf } from './agents';

// The Agents of Work: a row per resolver slot, the planner and the triage, the publisher only while
// it works; what each slot does — a session running, one queued, a question asked, else free — and
// where it links, the running session said before a queued one.

const NOW = Date.parse('2026-10-01T10:00:00.000Z');

const RESOLVING = sessionView({
  id: 'run-143',
  actorType: 'resolver',
  slot: 1,
  status: 'running',
  targetTicketKey: 'ACME-143',
  startedAt: '2026-10-01T09:48:00.000Z',
});

const PLANNING = sessionView({
  id: 'run-plan',
  actorType: 'planner',
  slot: 1,
  status: 'queued',
  planTitle: 'Refunds in the ledger',
});

const DECIDE = humanAction({
  id: 'ha-decide',
  message: 'Split the filter and the sort in two PRs?',
  actorType: 'resolver',
  slot: 2,
  ticketKey: 'ACME-139',
});

describe('the Agents of Work', () => {
  test('Given the member’s actors, when the list is built, then each resolver slot, the planner and the triage are rows, the idle publisher not', () => {
    const rows = agentRowsOf({ actors: ACTORS, runs: [], open: [] });

    expect(rows.map((row) => row.name)).toEqual([
      'Resolver 1',
      'Resolver 2',
      'Resolver 3',
      'Planner',
      'Triage',
    ]);
    expect(rows.every((row) => row.doing === 'free' && row.to === null)).toBe(true);
  });

  test('Given a session running, one queued and a question asked, when the list is built, then each slot says what it does and links to it', () => {
    const rows = agentRowsOf({ actors: ACTORS, runs: [RESOLVING, PLANNING], open: [DECIDE] });

    expect(
      rows.map((row) => ({ name: row.name, line: agentLineOf(row, NOW), to: row.to })),
    ).toEqual([
      { name: 'Resolver 1', line: 'ACME-143 · 12m 0s', to: '/runs/run-143' },
      { name: 'Resolver 2', line: 'Waits for you', to: '/work/ha-decide' },
      { name: 'Resolver 3', line: 'Free', to: null },
      { name: 'Planner', line: 'Refunds in the ledger · queued', to: '/runs/run-plan' },
      { name: 'Triage', line: 'Free', to: null },
    ]);
  });

  test('Given the publisher at work, when the list is built, then it is listed while it is', () => {
    const publishing = sessionView({
      id: 'run-publish',
      actorType: 'publisher',
      slot: 1,
      status: 'running',
      planTitle: 'Refunds in the ledger',
      startedAt: '2026-10-01T09:59:00.000Z',
    });

    const rows = agentRowsOf({ actors: [actorView('publisher')], runs: [publishing], open: [] });

    expect(rows.map((row) => [row.name, row.doing])).toEqual([['Publisher', 'running']]);
  });

  test('Given a slot with a session running and one queued, when its row is built, then it says the running one', () => {
    const next = sessionView({ id: 'run-next', actorType: 'resolver', slot: 1, status: 'queued' });

    const [first] = agentRowsOf({
      actors: [actorView('resolver', 1)],
      runs: [next, RESOLVING],
      open: [],
    });

    expect(first?.to).toBe('/runs/run-143');
  });
});

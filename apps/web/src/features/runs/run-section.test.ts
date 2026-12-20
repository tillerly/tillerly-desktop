import { describe, expect, test } from 'vitest';
import { runSectionOf } from './run-section';

// The page a session's work belongs to (D218), which the sidebar lights on its page and its
// breadcrumb names first: its plan's Plans, its Builder ticket's Builder, its triage's Triage, else
// Work — a triage of no project included, which has no triages beside it.

const session = ({
  actorType = 'resolver',
  planId = null,
  targetTicketKey = null,
  followUpTicketKey = null,
  ticketKeys = [],
  projectId = 'project-checkout',
}: Partial<Parameters<typeof runSectionOf>[0]> = {}): Parameters<typeof runSectionOf>[0] => ({
  actorType,
  planId,
  targetTicketKey,
  followUpTicketKey,
  ticketKeys,
  projectId,
});

describe('runSectionOf', () => {
  test.each([
    ['a plan’s turn', '/plans', session({ actorType: 'planner', planId: 'plan-7' })],
    ['a plan’s publishing', '/plans', session({ actorType: 'publisher', planId: 'plan-7' })],
    ['a resolver on its ticket', '/builder', session({ targetTicketKey: 'PAYX-1' })],
    ['a resolver following a ticket up', '/builder', session({ followUpTicketKey: 'PAYX-2' })],
    ['a resolver that claimed a ticket', '/builder', session({ ticketKeys: ['PAYX-3'] })],
    ['a triage', '/triage', session({ actorType: 'triage' })],
    ['a resolver holding no ticket yet', '/work', session()],
    ['a planner of no plan', '/work', session({ actorType: 'planner' })],
    ['a triage of no project', '/work', session({ actorType: 'triage', projectId: null })],
  ])('Given %s, when its page is open, then the sidebar lights %s', (_case, to, run) => {
    expect(runSectionOf(run).to).toBe(to);
  });
});

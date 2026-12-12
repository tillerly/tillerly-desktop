import { describe, expect, test } from 'vitest';
import { startOf } from './human-action-start';
import type { HumanActionView } from '@tillerly/contracts/work/human-actions/human-actions.types';

// `startOf`, which items start their ticket from Work: an open item of the triage on a bug it
// filed, in the project the triage read; none for an item done, a resolver's, or one on no ticket.

const action = (change: Partial<HumanActionView> = {}): HumanActionView => ({
  id: 'action-1',
  projectId: 'project-1',
  projectName: 'checkout',
  codeHostRepo: null,
  actorType: 'triage',
  slot: 1,
  ticketKey: 'ACME-7',
  pullRequestId: null,
  pullRequestUrl: null,
  runId: 'run-1',
  message: 'Groom "Fee missing", then start it from the Builder, or close it',
  done: false,
  doneAt: null,
  createdAt: '2026-10-05T10:00:00.000Z',
  stop: null,
  ...change,
});

describe('startOf: which items start their ticket from Work', () => {
  test('Given an open item of the triage on a bug it filed, when its row is drawn, then it starts that bug in the project the triage read', () => {
    expect(startOf(action())).toEqual({
      ticketKey: 'ACME-7',
      repositories: [{ id: 'project-1', name: 'checkout', read: true, codeHost: null }],
      newBranch: null,
    });
  });

  test.each([
    ['done', { done: true }],
    ["a resolver's", { actorType: 'resolver' as const }],
    ['on no ticket', { ticketKey: null }],
  ])('Given an item %s, when its row is drawn, then it offers no start', (_, change) => {
    expect(startOf(action(change))).toBeNull();
  });
});

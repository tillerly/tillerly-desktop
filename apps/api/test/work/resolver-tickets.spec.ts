import { describe, expect, test } from 'vitest';
import type { PullRequest } from '../../src/connectors/code-hosts/code-hosts.interface';
import { ResolverTicketsUtils } from '../../src/work/tickets/utils/resolver-tickets.utils';
import type { TicketRecord } from '../../src/work/work.interface';
import { OWNER } from '../tenancy/owner-fixtures';

// `ResolverTicketsUtils`, what a resolver's slot sees and may do: its own open tickets apart from
// those other resolvers hold, and of a repository's open pull requests only those of an open
// ticket's branch, whatever its name, each with that ticket (D136).

const resolverTickets = new ResolverTicketsUtils();

const AT = new Date('2026-10-05T08:00:00Z');

const ticket = (key: string, slot: number, branch: string | null = null): TicketRecord => ({
  id: `ticket-${key}`,
  owner: OWNER,
  projectId: 'project-checkout',
  key,
  slot,
  branch,
  pullRequestId: null,
  headCommit: null,
  status: 'in_progress',
  lastCommentSeen: null,
  reviewCommentCursor: null,
  waitingSince: null,
  notes: null,
  claimedAt: AT,
  createdAt: AT,
  updatedAt: AT,
});

const pullRequest = (id: number, sourceBranch: string | null): PullRequest => ({
  id,
  title: `PR ${id}`,
  state: 'open',
  sourceBranch,
  destinationBranch: 'develop',
  author: null,
  authorIds: [],
  createdOn: null,
  updatedOn: null,
  mergeCommit: null,
  headCommit: null,
});

describe("ResolverTicketsUtils: what a resolver's slot sees and may do", () => {
  test('Given the open tickets of a project, when resolver 2 reads its state, then its own are apart from the ones other resolvers hold', () => {
    const closed = ticket('ACME-9', 2);
    const state = resolverTickets.stateOf(
      {
        open: [ticket('ACME-1', 1), ticket('ACME-2', 2), ticket('ACME-3', 3)],
        recentlyClosed: [closed],
      },
      2,
    );

    expect(state.own.map((own) => own.key)).toEqual(['ACME-2']);
    expect(state.otherResolvers.map((other) => [other.key, other.slot])).toEqual([
      ['ACME-1', 1],
      ['ACME-3', 3],
    ]);
    expect(state.recentlyClosed).toEqual([closed]);
  });

  test("Given the open pull requests of a repository, when a resolver lists them, then only those of an open ticket's branch are there, whatever its name, each with that ticket (D136)", () => {
    const listed = resolverTickets.pullRequestsOf(
      [
        pullRequest(7, 'fix/ACME-1'),
        pullRequest(8, 'feature/manual'),
        pullRequest(9, 'feat/ACME-4'),
        pullRequest(3, 'ACME-5-spike'),
      ],
      [ticket('ACME-1', 2, 'fix/ACME-1'), ticket('ACME-5', 1, 'ACME-5-spike')],
    );

    expect(listed.map((pr) => [pr.id, pr.sourceBranch, pr.trackedBy])).toEqual([
      [7, 'fix/ACME-1', { ticketKey: 'ACME-1', resolver: 2 }],
      [3, 'ACME-5-spike', { ticketKey: 'ACME-5', resolver: 1 }],
    ]);
  });
});

import { ResolverTicketsUtils } from '../../src/work/tickets/utils/resolver-tickets.utils';
import { describe, expect, test } from 'vitest';
import { OwnershipUtils } from '../../src/tenancy/utils/ownership.utils';
import type { CodeHost } from '../../src/connectors/code-hosts/code-host.port';
import { CodeHostsService } from '../../src/connectors/code-hosts/code-hosts.service';
import type { HumanActionRepository } from '../../src/work/human-actions/human-action.repository';
import type { TicketMapper } from '../../src/work/tickets/ticket.mapper';
import type { TicketRepository } from '../../src/work/tickets/ticket.repository';
import { TicketsService } from '../../src/work/tickets/tickets.service';
import type { FollowedTicketRepository } from '../../src/work/tickets/followed-ticket.repository';
import { ClosureRulesUtils } from '../../src/work/tickets/utils/closure-rules.utils';
import { TicketOwnershipUtils } from '../../src/work/tickets/utils/ticket-ownership.utils';
import { PlannedTicketUtils } from '../../src/work/tickets/utils/planned-ticket.utils';
import type { FollowedTicket, TicketRecord } from '../../src/work/work.interface';
import type { TicketPatch } from '../../src/work/work.types';
import { OWNER } from '../tenancy/owner-fixtures';
import type { OwnerRef } from '../../src/tenancy/tenancy.interface';
import type { PullRequestState } from '../../src/connectors/code-hosts/code-hosts.types';
import { TicketBranchUtils } from '../../src/work/tickets/utils/ticket-branch.utils';
import { RepositoryUrlUtils } from '../../src/common/utils/repository-url.utils';

// A resolver closes a ticket only as its code host says its pull request is closed:
// `ClosureRulesUtils` allows merged on a merged pull request and declined on one closed unmerged,
// and refuses the rest — merged on one closed unmerged, one still open (with its real state),
// declined on a merged one, none to read —; and `TicketsService.updateOwn` over stand-ins writes
// nothing while the pull request is open, writes once it is merged, and asks the code host nothing
// for a status that closes nothing. `CodeHostsService` is built with the real `RepositoryUrlUtils`
// (D164).

const rules = new ClosureRulesUtils();

describe('ClosureRulesUtils.refusalOf', () => {
  test('Given a pull request merged on its code host, when the ticket is set merged, then it is allowed', () => {
    expect(
      rules.refusalOf({
        key: 'PAY-1',
        status: 'merged',
        pullRequestId: 7,
        pullRequestState: 'merged',
      }),
    ).toBeNull();
  });

  test('Given a pull request closed unmerged (declined or superseded), when the ticket is set declined, then it is allowed', () => {
    expect(
      rules.refusalOf({
        key: 'PAY-1',
        status: 'declined',
        pullRequestId: 7,
        pullRequestState: 'closed',
      }),
    ).toBeNull();
  });

  test('Given a pull request closed unmerged, when the ticket is set merged, then it is refused', () => {
    expect(
      rules.refusalOf({
        key: 'PAY-1',
        status: 'merged',
        pullRequestId: 7,
        pullRequestState: 'closed',
      })?.code,
    ).toBe('PULL_REQUEST_NOT_CLOSED');
  });

  test('Given a pull request still open, when the ticket is set merged, then it is refused with the real state', () => {
    expect(
      rules.refusalOf({
        key: 'PAY-1',
        status: 'merged',
        pullRequestId: 7,
        pullRequestState: 'open',
      })?.message,
    ).toBe('PAY-1 cannot be set merged: PR #7 is open on the code host. Its status is unchanged');
  });

  test('Given a pull request merged, when the ticket is set declined, then it is refused', () => {
    expect(
      rules.refusalOf({
        key: 'PAY-1',
        status: 'declined',
        pullRequestId: 7,
        pullRequestState: 'merged',
      })?.code,
    ).toBe('PULL_REQUEST_NOT_CLOSED');
  });

  test('Given no pull request to read, when the ticket is set merged, then it is refused', () => {
    expect(
      rules.refusalOf({
        key: 'PAY-1',
        status: 'merged',
        pullRequestId: null,
        pullRequestState: null,
      })?.message,
    ).toBe(
      'PAY-1 cannot be set merged: it has no pull request on the code host to check. Its status is unchanged',
    );
  });
});

// The service over stand-ins: a ticket of ws/checkout on Bitbucket with PR #7, whose state there
// each test states, and the patches it wrote.
const updateWith = (state: PullRequestState) => {
  const written: TicketPatch[] = [];
  const read: number[] = [];
  const ticket = {
    id: 't1',
    owner: OWNER,
    key: 'PAY-1',
    pullRequestId: 7,
    codeHost: 'bitbucket',
    codeHostRepo: 'ws/checkout',
  };
  const service = new TicketsService(
    {
      findFollowed: () => Promise.resolve(ticket as FollowedTicket),
      changeOwn: (_tenant: unknown, _ref: unknown, patch: TicketPatch) => {
        written.push(patch);
        return Promise.resolve(1);
      },
      findByKey: () => Promise.resolve(ticket as unknown as TicketRecord),
      linkRun: () => Promise.resolve(),
    } as unknown as TicketRepository,
    {} as FollowedTicketRepository,
    {} as HumanActionRepository,
    {} as TicketMapper,
    new CodeHostsService(
      [
        {
          connectorKey: 'bitbucket',
          getPullRequest: (owner: OwnerRef, { id }: { id: number }) => {
            expect(owner).toBe(OWNER);
            read.push(id);
            return Promise.resolve({ id, state });
          },
        } as unknown as CodeHost,
      ],
      new RepositoryUrlUtils(),
    ),
    rules,
    new PlannedTicketUtils(new TicketBranchUtils()),
    new TicketOwnershipUtils(),
    new OwnershipUtils(),
    new ResolverTicketsUtils(),
  );
  const update = (patch: TicketPatch) =>
    service.updateOwn({ projectId: 'p1', key: 'PAY-1', slot: 1, runId: 'r1', owner: OWNER, patch });
  return { update, written, read };
};

describe("TicketsService.updateOwn: a resolver's closing status is checked on its code host", () => {
  test('Given its pull request still open, when a resolver sets its ticket merged, then nothing is written', async () => {
    const { update, written } = updateWith('open');

    await expect(update({ status: 'merged' })).rejects.toThrow('PR #7 is open on the code host');
    expect(written).toEqual([]);
  });

  test('Given its pull request merged, when a resolver sets its ticket merged, then it is written', async () => {
    const { update, written, read } = updateWith('merged');

    await update({ status: 'merged' });

    expect({ read, written }).toEqual({ read: [7], written: [{ status: 'merged' }] });
  });

  test('Given a status that closes nothing, when a resolver sets it, then the code host is not asked', async () => {
    const { update, written, read } = updateWith('open');

    await update({ status: 'pr_open', notes: 'waiting for review' });

    expect({ read, written }).toEqual({
      read: [],
      written: [{ status: 'pr_open', notes: 'waiting for review' }],
    });
  });
});

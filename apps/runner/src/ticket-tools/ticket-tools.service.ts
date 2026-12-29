import { Injectable } from '@nestjs/common';
import { assertFound, assertNoRefusal } from '../common/assert';
import type { ExecResult } from '../common/common.interface';
import type { TicketPlace } from '../projects/projects.interface';
import { CloneTurnsService } from '../projects/clone-turns.service';
import { GitUtils } from '../projects/utils/git.utils';
import { ManagedCloneUtils } from '../projects/utils/managed-clone.utils';
import { TicketRepositoryUtils } from '../projects/utils/ticket-repository.utils';
import {
  BranchNotPushed,
  TicketBranchHasNoCommit,
  TicketNotOfSession,
} from './ticket-tools.errors';
import type {
  OpenedWorktree,
  PushedBranch,
  RemovedWorktree,
  RunningSession,
  SyncedWorktree,
} from './ticket-tools.interface';

// What the tools of the Runner's MCP server do for a resolver's session (D24, D86): what needs the code
// host or writes what the session's sandbox protects. Each takes a ticket of the session — one its job
// carried —, never a command or a path. Each takes the clone's turn with the checkout's
// (CloneTurnsService): one `.git`, several sessions, and a session's tools called at once. A fetch that
// fails is said, and the tool goes on with what was fetched before.
@Injectable()
export class TicketToolsService {
  constructor(
    private readonly repositories: TicketRepositoryUtils,
    private readonly clones: ManagedCloneUtils,
    private readonly turns: CloneTurnsService,
    private readonly git: GitUtils,
  ) {}

  // The clone fetched, then the ticket's repository ready: made on its branch when it is not there.
  open(session: RunningSession, ticket: string): Promise<OpenedWorktree> {
    const place = this.placeOf(session, ticket);
    return this.turns.inTurn(place.clone, async () => {
      const fetched = await this.clones.fetch(place.clone, place.sshKeyPath, session.stopping);
      const madeFrom = await this.repositories.ready(place, session.stopping);
      return {
        worktree: place.worktree,
        branch: place.branch,
        madeFrom,
        fetchFailed: this.failureOf(fetched),
      };
    });
  }

  // The clone fetched, and where the base branch and the ticket's branch are on the code host: the
  // session brings them into its worktree itself, from the clone (`git fetch origin`).
  sync(session: RunningSession, ticket: string): Promise<SyncedWorktree> {
    const place = this.placeOf(session, ticket);
    return this.turns.inTurn(place.clone, async () => {
      const fetched = await this.clones.fetch(place.clone, place.sshKeyPath, session.stopping);
      const [base, branch] = await Promise.all([
        this.repositories.remoteTip(place.clone, place.baseBranch, session.stopping),
        this.repositories.remoteTip(place.clone, place.branch, session.stopping),
      ]);
      return {
        baseBranch: { name: place.baseBranch, commit: base },
        branch: { name: place.branch, commit: branch },
        fetchFailed: this.failureOf(fetched),
      };
    });
  }

  // The head of the ticket's branch pushed to the code host as that branch, never forced.
  push(session: RunningSession, ticket: string): Promise<PushedBranch> {
    const place = this.placeOf(session, ticket);
    return this.turns.inTurn(place.clone, async () => {
      const commit = assertFound(
        await this.repositories.reconfiguredHead(place, session.stopping),
        () => new TicketBranchHasNoCommit(place.key, place.branch),
      );
      const pushed = await this.repositories.push(place, commit, session.stopping);
      assertNoRefusal(
        pushed.code === 0 ? null : new BranchNotPushed(place.branch, this.git.reasonOf(pushed)),
      );
      return { branch: place.branch, commit };
    });
  }

  // The ticket's worktree and its git data deleted, in the clone's turn: never under an open of it.
  remove(session: RunningSession, ticket: string): Promise<RemovedWorktree> {
    const place = this.placeOf(session, ticket);
    return this.turns.inTurn(place.clone, async () => {
      await this.repositories.remove(place);
      return { removed: place.worktree };
    });
  }

  private placeOf({ tickets }: RunningSession, key: string): TicketPlace {
    return assertFound(
      tickets.find((ticket) => ticket.key === key),
      () =>
        new TicketNotOfSession(
          key,
          tickets.map((ticket) => ticket.key),
        ),
    );
  }

  private failureOf(fetched: ExecResult): string | null {
    return fetched.code === 0 ? null : this.git.reasonOf(fetched);
  }
}

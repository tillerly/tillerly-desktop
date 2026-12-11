import { Injectable } from '@nestjs/common';
import { BuilderService } from '../builder/builder.service';
import { assertFound, assertNoRefusal } from '../common/assert';
import { ProjectQueriesService } from '../projects/project-queries.service';
import { RunnerOwnersService } from '../runners/runner-owners.service';
import { RunnerPresenceService } from '../runners/runner-presence.service';
import type { PairedRunnerRef } from '../runners/runners.interface';
import { RunnerAnswerUtils } from '../runners/utils/runner-answer.utils';
import { RunQueriesService } from '../runs/views/run-queries.service';
import type { OwnerRef } from '../tenancy/tenancy.interface';
import { TicketQueriesService } from '../work/tickets/ticket-queries.service';
import { WorktreeMapper } from './worktree.mapper';
import { NO_WORKTREES } from './worktrees.constants';
import { WorktreeNotListed } from './worktrees.errors';
import type { WorktreesState, WorktreeUseOf } from './worktrees.interface';
import type {
  ListedWorktree,
  RunnerWorktreesBody,
} from '@tillerly/runner/protocol/worktrees/worktrees.types';
import { WorktreesStateUtils } from './utils/worktrees-state.utils';
import { WorktreeUseUtils } from './utils/worktree-use.utils';
import type { WorktreesView, WorktreeView } from './worktrees.types';

// The worktrees of each person's Runner (D84, D175): listed by the Runner on its machine — at
// its hello, when a session ends, after a deletion and when asked —, kept in the API's memory (no
// table) for each member of the person, and deleted by them, asked as Check is. Every tenant of the
// person lists all of the machine's worktrees, each resolved against that tenant's projects; a listing
// a tenant's page asked answers that tenant's ask, and refreshes every tenant's list. The
// Runner never deletes one on its own, and deletes only one it listed, by its id. A worktree a session
// of the person — in any tenant of theirs — is queued or running on — on its ticket, on its slot, or on
// any project when it is of none of that tenant's — is not deleted.
@Injectable()
export class WorktreesService {
  private readonly states = new Map<string, WorktreesState>();

  constructor(
    private readonly presence: RunnerPresenceService,
    private readonly owners: RunnerOwnersService,
    private readonly answers: RunnerAnswerUtils,
    private readonly projects: ProjectQueriesService,
    private readonly tickets: TicketQueriesService,
    private readonly runs: RunQueriesService,
    private readonly builder: BuilderService,
    private readonly use: WorktreeUseUtils,
    private readonly transitions: WorktreesStateUtils,
    private readonly mapper: WorktreeMapper,
  ) {}

  async view(owner: OwnerRef): Promise<WorktreesView> {
    const state = this.stateOf(owner);
    const now = new Date();
    const uses = await this.usesOf(owner, state.worktrees);
    return this.mapper.toListingView(
      state,
      this.answers.answerOf({
        askedAt: state.askedAt,
        answeredAskAt: state.answeredAskAt,
        answeredAt: state.answeredAt,
        now,
      }),
      state.worktrees.map((listed, index): WorktreeView =>
        this.mapper.toView(listed, {
          project: uses[index].project,
          builderTicketId: uses[index].builderTicketId,
          inUse: uses[index].use !== null,
          removal: this.transitions.removalOf(state, listed.id, now),
        }),
      ),
    );
  }

  // Refresh: refused RUNNER_OFFLINE when the person's Runner is not connected.
  async refresh(owner: OwnerRef): Promise<void> {
    const askedAt = await this.presence.ask(owner, 'worktrees');
    this.save(owner, this.transitions.asked(this.stateOf(owner), askedAt));
  }

  // Delete: refused for a worktree the Runner did not list last, one a session of the person keeps in
  // any tenant of theirs, and RUNNER_OFFLINE. The Runner deletes it and lists them again.
  async remove(owner: OwnerRef, id: string): Promise<void> {
    const listed = assertFound(
      this.stateOf(owner).worktrees.find((worktree) => worktree.id === id) ?? null,
      () => new WorktreeNotListed(),
    );
    for (const each of await this.owners.ownersOf(await this.owners.userOf(owner))) {
      const [{ ticket, use }] = await this.usesOf(each, [listed]);
      assertNoRefusal(this.use.refusalOf(ticket, use));
    }
    const askedAt = await this.presence.askToRemove(owner, id);
    this.save(owner, this.transitions.askedToRemove(this.stateOf(owner), id, askedAt));
  }

  // POST /api/runner/worktrees: the Runner's worktrees as it listed them now — the last listing kept
  // when it could not list them —, told to every member of its person: the listing asked answers the
  // ask of the tenant that asked it unless a later one is answered already, why that listing failed,
  // and the deletion it answers, if it does.
  async reported({ runnerId, userId }: PairedRunnerRef, body: RunnerWorktreesBody): Promise<void> {
    const now = new Date();
    for (const owner of await this.owners.ownersOf(userId)) {
      this.save(
        owner,
        this.transitions.reported(
          this.stateOf(owner),
          runnerId,
          this.transitions.toldTo(body, owner.tenantId),
          now,
        ),
      );
    }
  }

  // Of each worktree: the member's project it is of, its ticket and its Builder ticket, and what keeps
  // it from being deleted.
  private async usesOf(
    owner: OwnerRef,
    worktrees: readonly ListedWorktree[],
  ): Promise<WorktreeUseOf[]> {
    const folders = worktrees.map((worktree) => worktree.folder);
    const [projects, active, tickets, builderTickets] = await Promise.all([
      this.projects.allRecords(owner),
      this.runs.activeOf(owner),
      this.tickets.byKeys(owner, folders),
      this.builder.refsOf(owner, folders),
    ]);
    return worktrees.map((listed) => {
      const ofClone = this.use.projectsOf(listed, projects);
      const ticket = this.use.ticketOf(listed, ofClone, tickets, owner);
      return {
        project: ofClone.map(({ id, name }) => ({ id, name }))[0] ?? null,
        ticket,
        builderTicketId: this.use.builderTicketOf(listed, builderTickets),
        use: this.use.useOf(ticket, active),
      };
    });
  }

  private stateOf(owner: OwnerRef): WorktreesState {
    return this.states.get(this.keyOf(owner)) ?? NO_WORKTREES;
  }

  private save(owner: OwnerRef, state: WorktreesState): void {
    this.states.set(this.keyOf(owner), state);
  }

  private keyOf({ tenantId, memberId }: OwnerRef): string {
    return `${tenantId}:${memberId}`;
  }
}

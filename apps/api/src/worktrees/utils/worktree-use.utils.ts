import { Injectable } from '@nestjs/common';
import type { DomainError } from '../../common/domain-error';
import { RepositoryUrlUtils } from '../../common/utils/repository-url.utils';
import type { BuilderTicketRef } from '../../builder/builder.interface';
import type { ProjectRecord } from '../../projects/projects.interface';
import type { PlanWorkRun } from '../../runs/runs.interface';
import type { OwnerRef } from '../../tenancy/tenancy.interface';
import type { TicketRecord } from '../../work/work.interface';
import { WorktreeInUse, WorktreeOfNoProjectInUse, WorktreeSlotInUse } from '../worktrees.errors';
import type { WorktreeTicket, WorktreeUseFacts, WorktreeUseRule } from '../worktrees.interface';
import type { ListedWorktree } from '@tillerly/runner/protocol/worktrees/worktrees.types';
import type { WorktreeUse } from '../worktrees.types';

// Whose a worktree of the member's Runner is (D84): the member's projects of its clone, the
// ticket its folder names, and whether a session of theirs keeps it from being deleted.
@Injectable()
export class WorktreeUseUtils {
  // Which sessions work on a slot's every open ticket: a resolver's.
  private readonly onSlot: Record<PlanWorkRun['actorType'], boolean> = {
    triage: false,
    resolver: true,
    planner: false,
    publisher: false,
  };

  // The first that holds says why a session of the member keeps the worktree: one on its ticket, a
  // resolver's on its slot, of a project of its clone; any one, for a worktree of no project of theirs
  // — which project it is of is not known.
  private readonly rules: readonly WorktreeUseRule[] = [
    {
      holds: ({ ticket, run }) =>
        this.isOfProject(ticket, run.projectId) && run.ticketKey === ticket.ticket,
      use: 'ticket',
    },
    {
      holds: ({ ticket, run }) =>
        this.isOfProject(ticket, run.projectId) && run.onSlot && run.slot === ticket.slot,
      use: 'slot',
    },
    { holds: ({ ticket }) => ticket.projectIds.length === 0, use: 'no_project' },
  ];

  private readonly refusals: Record<WorktreeUse, (ticket: WorktreeTicket) => DomainError> = {
    ticket: ({ ticket }) => new WorktreeInUse(ticket),
    slot: ({ slot }) => new WorktreeSlotInUse(slot),
    no_project: () => new WorktreeOfNoProjectInUse(),
  };

  constructor(private readonly repositories: RepositoryUrlUtils) {}

  // The member's projects whose repository the worktree's clone is: by its folder, or by its remote
  // (as a scan finds a project's clone) — every one, two projects may have one repository.
  projectsOf(
    { clone, remoteUrl }: ListedWorktree,
    projects: readonly ProjectRecord[],
  ): ProjectRecord[] {
    return projects.filter(
      (each) => each.path === clone || this.sameRepository(remoteUrl, each.remoteUrl),
    );
  }

  // Whether a clone's remote and a project's name one repository, read by the one parser of a remote
  // (D164): whatever their form, on whichever SSH endpoint of the host. A missing remote is none.
  private sameRepository(clone: string | null, project: string | null): boolean {
    return clone !== null && project !== null && this.repositories.same(clone, project);
  }

  // The Builder ticket its folder names, by its id: Settings › Worktrees opens it; none when no
  // Builder ticket has that key.
  builderTicketOf({ folder }: ListedWorktree, refs: readonly BuilderTicketRef[]): string | null {
    return refs.find((ref) => ref.key === folder)?.id ?? null;
  }

  // The ticket of the worktree: its folder names it, and its slot is its folder's — else the slot of
  // the member's ticket of that key on one of those projects, for one of a layout before the slots'
  // folders.
  ticketOf(
    { folder, slot }: ListedWorktree,
    projects: readonly ProjectRecord[],
    tickets: readonly TicketRecord[],
    { memberId }: OwnerRef,
  ): WorktreeTicket {
    const projectIds = projects.map((project) => project.id);
    const ticket = tickets.find(
      (each) =>
        each.key === folder &&
        projectIds.includes(each.projectId) &&
        each.owner.memberId === memberId,
    );
    return { projectIds, ticket: folder, slot: slot ?? ticket?.slot ?? null };
  }

  // Why a session of the member, queued or running, keeps the worktree from being deleted; none when
  // none does.
  useOf(ticket: WorktreeTicket, active: readonly PlanWorkRun[]): WorktreeUse | null {
    const facts = active.map((run): WorktreeUseFacts => ({
      ticket,
      run: {
        projectId: run.projectId,
        ticketKey: run.ticketKey,
        slot: run.slot,
        onSlot: this.onSlot[run.actorType],
      },
    }));
    return this.rules.find((rule) => facts.some(rule.holds))?.use ?? null;
  }

  // The refusal of the worktree's deletion, for what keeps it; none when nothing does.
  refusalOf(ticket: WorktreeTicket, use: WorktreeUse | null): DomainError | null {
    return use === null ? null : this.refusals[use](ticket);
  }

  private isOfProject({ projectIds }: WorktreeTicket, projectId: string | null): boolean {
    return projectId !== null && projectIds.includes(projectId);
  }
}

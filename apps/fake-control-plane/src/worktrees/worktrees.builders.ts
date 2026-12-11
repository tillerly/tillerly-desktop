import { HOUR_MS } from '@tillerly/contracts/common/common.constants';
import type { ProjectView } from '@tillerly/contracts/projects/projects.types';
import type { RunnerAnswer } from '@tillerly/contracts/runners/runners.types';
import type { TenantKind } from '@tillerly/contracts/tenants/tenants.types';
import type {
  WorktreeRemovalView,
  WorktreeView,
  WorktreesView,
} from '@tillerly/contracts/worktrees/worktrees.types';
import type {
  ListedWorktree,
  RunnerWorktreesBody,
} from '@tillerly/runner/protocol/worktrees/worktrees.types';
import type { AcmeWorld } from '../world/acme-world';
import type { TenantSeed } from '../world/world.interface';
import { ACME_WORKTREES, EXAMPLE_WORKTREES_ROOT, LISTED_HOURS_AGO } from './worktrees.constants';
import type { ExampleWorktree, WorktreesState } from './worktrees.interface';

// The views of the worktrees of the person's Runner, every field written: the example's listing, an
// answer awaited, a deletion asked, and what the Runner listed now.
export class WorktreesBuilders {
  private readonly examples: Record<TenantKind, () => WorktreesView> = {
    organization: () => ({
      answer: 'none',
      listedAt: this.world.isoAgo(LISTED_HOURS_AGO * HOUR_MS),
      failure: null,
      worktrees: ACME_WORKTREES.map((worktree) => this.example(worktree)),
    }),
    personal: () => ({ answer: 'none', listedAt: null, failure: null, worktrees: [] }),
  };

  constructor(private readonly world: AcmeWorld) {}

  stateOf(seed: TenantSeed): WorktreesState {
    return { view: this.examples[seed.tenant.kind]() };
  }

  // Whether the Runner's answer to a listing is awaited.
  answering(view: WorktreesView, answer: RunnerAnswer): WorktreesView {
    return { answer, listedAt: view.listedAt, failure: view.failure, worktrees: view.worktrees };
  }

  // The listing with a deletion asked of one of its worktrees.
  removing(view: WorktreesView, id: string): WorktreesView {
    const removal: WorktreeRemovalView = { answer: 'waiting', failure: null };
    return {
      answer: view.answer,
      listedAt: view.listedAt,
      failure: view.failure,
      worktrees: view.worktrees.map((worktree) =>
        worktree.id === id ? this.withRemoval(worktree, removal) : worktree,
      ),
    };
  }

  // POST /api/runner/worktrees: the worktrees as the Runner listed them now — the last listing kept
  // when it could not list them —, each named its project by its repository.
  reported(
    view: WorktreesView,
    body: RunnerWorktreesBody,
    projects: readonly ProjectView[],
  ): WorktreesView {
    return {
      answer: 'none',
      listedAt: this.world.now(),
      failure: body.failure,
      worktrees:
        body.worktrees === null
          ? view.worktrees
          : body.worktrees.map((listed) => this.listed(listed, projects)),
    };
  }

  private listed(listed: ListedWorktree, projects: readonly ProjectView[]): WorktreeView {
    const project = projects.find(
      (candidate) =>
        candidate.path === listed.clone || candidate.codeHostRepo?.endsWith(listed.repository),
    );
    return {
      id: listed.id,
      ticket: listed.folder,
      builderTicketId: null,
      repository: listed.repository,
      project: project === undefined ? null : { id: project.id, name: project.name },
      branch: listed.branch,
      changedAt: listed.changedAt,
      uncommitted: listed.uncommitted,
      notPushed: listed.notPushed,
      unread: listed.unread,
      oldLayout: false,
      path: listed.path,
      inUse: listed.unread === 'session',
      removal: null,
    };
  }

  private example(worktree: ExampleWorktree): WorktreeView {
    return {
      id: worktree.id,
      ticket: worktree.ticket,
      builderTicketId: worktree.builderTicketId,
      repository: worktree.repository,
      project: { id: worktree.projectId, name: worktree.projectName },
      branch: worktree.branch,
      changedAt: this.world.isoAgo(worktree.hoursAgo * HOUR_MS),
      uncommitted: worktree.uncommitted,
      notPushed: worktree.notPushed,
      unread: null,
      oldLayout: false,
      path: `${EXAMPLE_WORKTREES_ROOT}/${worktree.ticket}/${worktree.projectName}`,
      inUse: worktree.inUse,
      removal: null,
    };
  }

  private withRemoval(worktree: WorktreeView, removal: WorktreeRemovalView): WorktreeView {
    return {
      id: worktree.id,
      ticket: worktree.ticket,
      builderTicketId: worktree.builderTicketId,
      repository: worktree.repository,
      project: worktree.project,
      branch: worktree.branch,
      changedAt: worktree.changedAt,
      uncommitted: worktree.uncommitted,
      notPushed: worktree.notPushed,
      unread: worktree.unread,
      oldLayout: worktree.oldLayout,
      path: worktree.path,
      inUse: worktree.inUse,
      removal,
    };
  }
}

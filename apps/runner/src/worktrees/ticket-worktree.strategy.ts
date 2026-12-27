import { Injectable } from '@nestjs/common';
import type { ScannedRepository } from '../protocol/projects/projects.interface';
import { RealPathUtils } from '../projects/utils/real-path.utils';
import { TicketRepositoryUtils } from '../projects/utils/ticket-repository.utils';
import { WorktreeFoldersUtils } from '../projects/utils/worktree-folders.utils';
import { UNREAD_STATE } from './worktrees.constants';
import type {
  WorktreeGitState,
  WorktreeLayoutStrategy,
  WorktreePlace,
} from './worktrees.interface';
import { WorktreeGitUtils } from './utils/worktree-git.utils';
import { WorktreePlacesUtils } from './utils/worktree-places.utils';

// The tickets' repositories beside a clone (D86): in each slot's folder, <repository>.tickets/slot-<n>/
// <ticket> (`slot`), and directly in <repository>.tickets, the earlier layout before the slots'
// folders (`tickets`). Each is a repository of its own, whose configuration a session of its slot
// writes: git runs in one only after its configuration and hooks are the Runner's again.
@Injectable()
export class TicketWorktreeStrategy implements WorktreeLayoutStrategy {
  constructor(
    private readonly folders: WorktreeFoldersUtils,
    private readonly paths: RealPathUtils,
    private readonly repositories: TicketRepositoryUtils,
    private readonly git: WorktreeGitUtils,
    private readonly places: WorktreePlacesUtils,
  ) {}

  // The tickets' repositories of <repository>.tickets: in each slot's folder, and directly in it
  // (the earlier layout). A folder starting with a dot holds git data, or one being made.
  async placesOf(clone: ScannedRepository): Promise<WorktreePlace[]> {
    const layoutDir = this.folders.ticketsDirOf(clone.path);
    const places: WorktreePlace[] = [];
    for (const folder of await this.places.foldersIn(layoutDir)) {
      places.push(...(await this.placesIn(clone, layoutDir, folder)));
    }
    return places;
  }

  // The tickets' repositories of one folder of the layout: each in it when it is a slot's, itself
  // when it is a ticket's of the earlier layout.
  private async placesIn(
    clone: ScannedRepository,
    layoutDir: string,
    folder: string,
  ): Promise<WorktreePlace[]> {
    const slot = this.folders.slotOf(folder);
    return slot !== null
      ? (await this.places.foldersIn(folder)).map((worktree) =>
          this.placeOf(clone, layoutDir, worktree, { slot, slotDir: folder }),
        )
      : [this.placeOf(clone, layoutDir, folder, { slot: null, slotDir: null })];
  }

  // A ticket's repository whole (RealPathUtils.isTicketRepository), nothing in its path a link: its
  // worktree, its git data and the folder it is made in — a folder or not there — each below the
  // layout's folder.
  async isWhole(place: WorktreePlace): Promise<boolean> {
    const checks = await Promise.all([
      this.paths.isInside(place.layoutDir, place.worktree),
      this.paths.isInside(place.layoutDir, place.gitData),
      this.paths.isInside(place.layoutDir, place.partial),
      this.paths.isTicketRepository(place),
    ]);
    return checks.every(Boolean);
  }

  // A ticket's repository, read once its configuration and hooks are the Runner's again; one not
  // there whole says nothing.
  async stateOf(place: WorktreePlace, signal: AbortSignal): Promise<WorktreeGitState> {
    return (await this.repositories.reconfiguredIfPresent(place, signal))
      ? this.git.stateOf([`--git-dir=${place.gitData}`, `--work-tree=${place.worktree}`], signal)
      : UNREAD_STATE.git;
  }

  // Its worktree, its git data and its partial folder deleted.
  remove(place: WorktreePlace): Promise<void> {
    return this.repositories.remove(place);
  }

  private placeOf(
    clone: ScannedRepository,
    layoutDir: string,
    worktree: string,
    { slot, slotDir }: Pick<WorktreePlace, 'slot' | 'slotDir'>,
  ): WorktreePlace {
    return {
      id: this.places.idOf(worktree),
      layout: slot === null ? 'tickets' : 'slot',
      clone: clone.path,
      layoutDir,
      worktree,
      ...this.folders.ticketRepositoryOf(worktree),
      slot,
      slotDir,
      branch: null,
    };
  }
}

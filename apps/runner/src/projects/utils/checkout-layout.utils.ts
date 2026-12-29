import { Inject, Injectable } from '@nestjs/common';
import { join } from 'node:path';
import { MAX_RESOLVERS } from '../../protocol/actors/actors.constants';
import { PathContainmentUtils } from '../../common/utils/path-containment.utils';
import { RUNNER_CONFIG } from '../../config/config.constants';
import type { RunnerConfig } from '../../config/config.interface';
import { TICKET_FOLDER_UNSAFE } from '../projects.constants';
import type { LaidOutArea, TicketPlace, TicketPlaceInput } from '../projects.interface';
import type {
  CheckoutKind,
  CheckoutRequestOf,
  CheckoutTable,
} from '../../protocol/projects/projects.types';
import type { ProjectPathOf } from '../projects.types';
import { CheckoutPlaceholdersUtils } from './checkout-placeholders.utils';
import { WorktreeFoldersUtils } from './worktree-folders.utils';

// The working area of each kind of session, once its repositories are found on this machine —
// whichever checkout finds them: a triage works in its repository; a resolver in its repository, the
// folder of its slot's tickets' repositories beside it (D86); a plan in <dataDir>/plans/<id>, reading
// its repositories in their order — refused when its id is not one folder's name under
// <dataDir>/plans (D176). Every session is given its clones beside its working folder, its own
// among them, for their guidance: no source of settings reads a working folder's CLAUDE.md,
// an added folder's is read; a clone is never written all the same.
@Injectable()
export class CheckoutLayoutUtils {
  // Every slot a resolver may have: the folder of each is made before a session starts, so that the
  // sandbox of the others denies a folder that is there.
  private readonly slots = Array.from({ length: MAX_RESOLVERS }, (_, index) => index + 1);

  private readonly areas: CheckoutTable<(pathOf: ProjectPathOf) => Promise<LaidOutArea>> = {
    repository:
      ({ project }) =>
      async (pathOf) => {
        const repoPath = await pathOf(project);
        return {
          area: {
            cwd: repoPath,
            addDirs: [repoPath],
            ensureDirs: [],
            writable: [],
            repoPath,
            paths: { repoPath },
            tickets: [],
            otherSlotsTickets: [],
          },
          clones: [repoPath],
        };
      },
    worktrees:
      ({ project, slot, tickets }) =>
      async (pathOf) => {
        const repoPath = await pathOf(project);
        const slotDirs = this.slots.map((each) => this.folders.slotDirOf(repoPath, each));
        const slotDir = this.folders.slotDirOf(repoPath, slot);
        return {
          area: {
            cwd: repoPath,
            addDirs: [slotDir, repoPath],
            ensureDirs: slotDirs.concat(this.folders.ticketDataDirsOf(slotDir)),
            writable: [slotDir],
            repoPath,
            paths: { repoPath, worktreesDir: slotDir },
            tickets: tickets.map((ticket) =>
              this.placeOf({ ticket, project, clone: repoPath, slotDir }),
            ),
            otherSlotsTickets: slotDirs.filter((dir) => dir !== slotDir),
          },
          clones: [repoPath],
        };
      },
    plan:
      ({ planId, repositories }) =>
      async (pathOf) => {
        const planDir = this.paths.childOf(this.config.plansDir, planId);
        const paths = await Promise.all(repositories.map(pathOf));
        return {
          area: {
            cwd: planDir,
            addDirs: paths,
            ensureDirs: [planDir],
            writable: [planDir],
            repoPath: null,
            paths: Object.fromEntries(
              paths.map((path, index) => [this.placeholders.repositoryPathName(index), path]),
            ),
            tickets: [],
            otherSlotsTickets: [],
          },
          clones: paths,
        };
      },
  };

  constructor(
    @Inject(RUNNER_CONFIG) private readonly config: RunnerConfig,
    private readonly placeholders: CheckoutPlaceholdersUtils,
    private readonly folders: WorktreeFoldersUtils,
    private readonly paths: PathContainmentUtils,
  ) {}

  // Where a ticket's repository is, in its slot's folder <repository>.tickets/slot-<n>: its worktree
  // <slot>/<key>, its git data and the folder it is made in beside it (WorktreeFoldersUtils), the key
  // made one safe word; its fetch and its push with the SSH key of the project's account.
  private placeOf({ ticket, project, clone, slotDir }: TicketPlaceInput): TicketPlace {
    const worktree = join(slotDir, ticket.key.replace(TICKET_FOLDER_UNSAFE, '_'));
    const folders = this.folders.ticketRepositoryOf(worktree);
    return {
      key: ticket.key,
      branch: ticket.branch,
      clone,
      baseBranch: project.baseBranch,
      sshKeyPath: project.sshKeyPath,
      worktree,
      gitData: folders.gitData,
      partial: folders.partial,
    };
  }

  // The area of the request, each of its projects where pathOf finds it.
  areaOf<K extends CheckoutKind>(
    request: CheckoutRequestOf<K>,
    pathOf: ProjectPathOf,
  ): Promise<LaidOutArea> {
    return this.areas[request.kind](request)(pathOf);
  }
}

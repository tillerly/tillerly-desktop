import { Injectable } from '@nestjs/common';
import { readFile, realpath } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { assertNoRefusal } from '../common/assert';
import type { ScannedRepository } from '../protocol/projects/projects.interface';
import { RealPathUtils } from '../projects/utils/real-path.utils';
import { RepositoryScannerUtils } from '../projects/utils/repository-scanner.utils';
import { WorktreeFoldersUtils } from '../projects/utils/worktree-folders.utils';
import { WorktreeNotRemoved } from './worktrees.errors';
import type {
  PorcelainWorktree,
  WorktreeGitState,
  WorktreeLayoutStrategy,
  WorktreePlace,
} from './worktrees.interface';
import { WorktreeGitUtils } from './utils/worktree-git.utils';
import { WorktreePlacesUtils } from './utils/worktree-places.utils';

// The git worktrees of a clone in <repository>.auto-resolver, of the older layout
// (`auto_resolver`): read and removed through the clone's own git data for each, never the `.git`
// file a session could have written. The clone is the member's: its git is theirs.
@Injectable()
export class AutoResolverWorktreeStrategy implements WorktreeLayoutStrategy {
  constructor(
    private readonly folders: WorktreeFoldersUtils,
    private readonly paths: RealPathUtils,
    private readonly scanner: RepositoryScannerUtils,
    private readonly git: WorktreeGitUtils,
    private readonly places: WorktreePlacesUtils,
  ) {}

  // The git worktrees of the clone directly in <repository>.auto-resolver, each with the clone's git
  // data for it: the folder of <clone>/.git/worktrees whose `gitdir` names it.
  async placesOf(clone: ScannedRepository, signal: AbortSignal): Promise<WorktreePlace[]> {
    // As git names a worktree's folder: by its real path.
    const layoutDir = await realpath(this.folders.autoResolverDirOf(clone.path)).catch(() => null);
    const list = await this.git.run(
      ['-C', clone.path, 'worktree', 'list', '--porcelain', '-z'],
      signal,
    );
    const inLayout = (list.code === 0 ? this.porcelainOf(list.stdout) : []).filter(
      ({ worktree }) => dirname(worktree) === layoutDir,
    );
    const admins =
      inLayout.length > 0 ? await this.adminDirsOf(clone.path, signal) : new Map<string, string>();
    return inLayout.flatMap(({ worktree, branch }) =>
      [admins.get(worktree)].flatMap((gitData) =>
        gitData === undefined
          ? []
          : [
              {
                id: this.places.idOf(worktree),
                layout: 'auto_resolver' as const,
                clone: clone.path,
                layoutDir: dirname(worktree),
                worktree,
                gitData,
                // Nothing is made: git removes the worktree and its git data.
                partial: worktree,
                slot: null,
                slotDir: null,
                branch,
              },
            ],
      ),
    );
  }

  // A git worktree of the clone, still a folder of <repository>.auto-resolver, not a link, and the
  // clone's git data for it still there.
  async isWhole(place: WorktreePlace): Promise<boolean> {
    const checks = await Promise.all([
      this.paths.isInside(place.layoutDir, place.worktree),
      this.paths.isFolder(place.worktree),
      this.paths.isFolder(place.gitData),
    ]);
    return checks.every(Boolean);
  }

  // Read through the clone's git data for it, its branch the one the clone's list names.
  async stateOf(place: WorktreePlace, signal: AbortSignal): Promise<WorktreeGitState> {
    return {
      ...(await this.git.stateOf(
        [`--git-dir=${place.gitData}`, `--work-tree=${place.worktree}`],
        signal,
      )),
      branch: place.branch,
    };
  }

  // A git worktree of the clone, removed by git with what it holds — locked too: its member asked —,
  // then its local branch, unless it is the one the clone's work starts from.
  async remove(place: WorktreePlace, signal: AbortSignal): Promise<void> {
    const removed = await this.git.run(
      ['-C', place.clone, 'worktree', 'remove', '--force', '--force', place.worktree],
      signal,
    );
    assertNoRefusal(removed.code === 0 ? null : new WorktreeNotRemoved(this.git.reasonOf(removed)));
    const base = await this.scanner.baseBranchOf(place.clone);
    for (const branch of [place.branch].flatMap((each) =>
      each !== null && each !== base ? [each] : [],
    )) {
      await this.git.run(['-C', place.clone, 'branch', '-D', '--', branch], signal);
    }
  }

  // The clone's git data of each of its worktrees, by the worktree's folder: <common dir>/worktrees/
  // <name>, whose `gitdir` file names <worktree>/.git.
  private async adminDirsOf(clone: string, signal: AbortSignal): Promise<Map<string, string>> {
    const common = await this.git.run(
      ['-C', clone, 'rev-parse', '--path-format=absolute', '--git-common-dir'],
      signal,
    );
    const worktrees = join(common.stdout.trim(), 'worktrees');
    const names = common.code === 0 ? await this.places.foldersIn(worktrees) : [];
    const found = await Promise.all(
      names.map((admin) =>
        readFile(join(admin, 'gitdir'), 'utf8').then(
          (gitdir): [string, string][] => [[dirname(gitdir.trim()), admin]],
          (): [string, string][] => [],
        ),
      ),
    );
    return new Map(found.flat());
  }

  // The blocks of `git worktree list --porcelain -z`: each worktree's folder and its branch, none when
  // detached. Each line ends with a NUL, each block with one more: a folder's name may hold a newline.
  private porcelainOf(stdout: string): PorcelainWorktree[] {
    return stdout
      .split('\0\0')
      .map((block) => block.split('\0'))
      .flatMap((lines) => {
        const worktree = lines.find((line) => line.startsWith('worktree '))?.slice(9);
        const branch = lines.find((line) => line.startsWith('branch refs/heads/'))?.slice(18);
        return worktree ? [{ worktree, branch: branch ?? null }] : [];
      });
  }
}

import { Inject, Injectable } from '@nestjs/common';
import { RUNNER_CONFIG } from '../../config/config.constants';
import type { RunnerConfig } from '../../config/config.interface';
import { CLONES_MAX_DEPTH } from '../projects.constants';
import type { FolderReading } from '../projects.interface';
import type { ScannedRepository } from '../../protocol/projects/projects.interface';
import { FileFailureUtils } from '../../common/utils/file-failure.utils';
import { OptionalUtils } from '../../common/utils/optional.utils';
import { RealPathUtils } from './real-path.utils';
import { RepositoryScannerUtils } from './repository-scanner.utils';
import { WorktreeFoldersUtils } from './worktree-folders.utils';

// The clones the Runner serves, on its machine: the repositories directly in its member's
// folder, and its own clones of the code host, <clonesDir>/<host>/<path of the repository> at any depth
// a code host's groups nest to. Beside each, the folders of its worktrees: <clone>.tickets (D86) and
// <clone>.auto-resolver, of the layout before. A link is never followed, a folder starting with a dot
// never read. A folder that cannot be read holds none for the listing of the worktrees; for a
// session's denials it refuses the session (a security check never fails open in silence): a folder hidden from the walk would leave
// the worktrees beside its clones writable. A folder that is not there holds none for both.
@Injectable()
export class ServedClonesUtils {
  constructor(
    @Inject(RUNNER_CONFIG) private readonly config: RunnerConfig,
    private readonly scanner: RepositoryScannerUtils,
    private readonly folders: WorktreeFoldersUtils,
    private readonly paths: RealPathUtils,
    private readonly optional: OptionalUtils,
    private readonly failures: FileFailureUtils,
  ) {}

  // Each clone, with its remote: the scan of each folder that holds some, one after the other.
  async clonesOf(folder: string | null): Promise<ScannedRepository[]> {
    let clones: ScannedRepository[] = [];
    for (const root of await this.rootsOf(folder, this.passingOver())) {
      clones = clones.concat(await this.scanner.scan(root).catch((): ScannedRepository[] => []));
    }
    return clones;
  }

  // The folders of worktrees beside every clone, there or not: the sandbox of a session denies those of
  // the other clones before one is made (D86). Refused when a folder of clones cannot be read.
  async worktreeFoldersOf(folder: string | null): Promise<string[]> {
    const read = this.refusing();
    let clones: string[] = [];
    for (const root of await this.rootsOf(folder, read)) {
      clones = clones.concat(await this.clonePathsIn(root, read));
    }
    return clones.flatMap((clone) => this.folders.allOf(clone));
  }

  // The member's folder, and each folder of <clonesDir> that holds a clone: its folders are walked down
  // to CLONES_MAX_DEPTH, never into a clone nor the folders of worktrees beside one.
  private async rootsOf(folder: string | null, read: FolderReading): Promise<string[]> {
    let roots: string[] = [];
    let level = [this.config.clonesDir];
    for (let depth = 0; depth < CLONES_MAX_DEPTH && level.length > 0; depth++) {
      let next: string[] = [];
      for (const dir of level) {
        const clones = await this.clonePathsIn(dir, read);
        roots = roots.concat(this.optional.itemsWhen(clones.length > 0, [dir]));
        next = next.concat(
          (await read.foldersIn(dir)).filter(
            (child) => !clones.includes(child) && !this.folders.isWorktreeFolder(child),
          ),
        );
      }
      level = next;
    }
    return this.optional.listOf(folder).concat(roots);
  }

  // The clones directly in a folder (RealPathUtils.isClone).
  private async clonePathsIn(dir: string, read: FolderReading): Promise<string[]> {
    const children = await read.foldersIn(dir);
    const isClone = await Promise.all(children.map((child) => read.isClone(child)));
    return children.filter((_, index) => isClone[index]);
  }

  // The listing's reading (RealPathUtils): a folder it cannot list holds none, a folder whose `.git` it
  // cannot read is no clone.
  private passingOver(): FolderReading {
    return {
      foldersIn: (path) => this.paths.foldersIn(path).catch((): string[] => []),
      isClone: (path) => this.paths.isClone(path).catch(() => false),
    };
  }

  // A session's denials' reading: a folder not there holds none; any other failure — a folder it may
  // not list, a `.git` it may not read — thrown.
  private refusing(): FolderReading {
    return {
      foldersIn: (path) =>
        this.paths
          .foldersIn(path)
          .catch((failure: unknown) => this.failures.absentOr<string[]>(failure, [])),
      isClone: (path) => this.paths.isClone(path),
    };
  }
}

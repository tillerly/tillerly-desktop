import { Injectable } from '@nestjs/common';
import { realpath, stat } from 'node:fs/promises';
import { basename, dirname, resolve } from 'node:path';
import { assertFound, assertNoRefusal } from '../../common/assert';
import { BASE_BRANCH_CANDIDATES, GIT_REMOTE_TIMEOUT_MS } from '../projects.constants';
import { MAX_LISTED_REPOSITORIES } from '../../protocol/projects/projects.constants';
import { ReposRootNotAFolder, TooManyRepositories, ReposRootNotSet } from '../projects.errors';
import type { ScannedRepository } from '../../protocol/projects/projects.interface';
import type { ListedFolder, ListedRepository } from '../../protocol/projects/projects.types';
import { listedRemoteUrlSchema } from '../../protocol/projects/projects.validators';
import { OptionalUtils } from '../../common/utils/optional.utils';
import { GitUtils } from './git.utils';
import { RealPathUtils } from './real-path.utils';

// The git repositories directly inside the root folder, on the Runner's machine (D85).
// Worktrees (a .git file) are skipped: the resolvers create theirs next to the repositories.
@Injectable()
export class RepositoryScannerUtils {
  constructor(
    private readonly gitUtils: GitUtils,
    private readonly paths: RealPathUtils,
    private readonly optional: OptionalUtils,
  ) {}

  // What a listing of the member's folder finds: the repositories directly in it, each with the branch
  // its work starts from, and which of the projects' folders it looks at. Refused when no folder is
  // set, it is not a folder, or it holds more repositories than a listing does.
  async listed(root: string | null, projectPaths: readonly string[]): Promise<ListedFolder> {
    const folder = assertFound(root, () => new ReposRootNotSet());
    assertNoRefusal((await this.isFolder(folder)) ? null : new ReposRootNotAFolder(folder));
    const scanned = await this.scan(folder);
    assertNoRefusal(
      scanned.length > MAX_LISTED_REPOSITORIES
        ? new TooManyRepositories(folder, MAX_LISTED_REPOSITORIES)
        : null,
    );
    const repositories: ListedRepository[] = [];
    for (const repository of scanned) {
      repositories.push({ ...repository, baseBranch: await this.baseBranchOf(repository.path) });
    }
    const looked = await Promise.all(projectPaths.map((path) => this.looksAt(folder, path)));
    return {
      outcome: 'listed',
      root: folder,
      repositories,
      inFolder: projectPaths.filter((_, index) => looked[index]),
    };
  }

  // One repository after the other: a folder of many clones never starts a git for each at once.
  async scan(root: string): Promise<ScannedRepository[]> {
    const repositories: ScannedRepository[] = [];
    for (const path of await this.paths.foldersIn(root)) {
      const repository = await this.repositoryAt(path);
      repositories.push(...this.optional.listOf(repository));
    }
    return repositories.sort((a, b) => a.name.localeCompare(b.name));
  }

  // Whether a scan of root looks at a repository's path: one directly inside it, both folders read as
  // the disk names them — through a symbolic link, in the case the disk has them, with no `//` — so
  // that one folder spelled two ways is one. A folder gone is read as written. A repository of
  // another member's folder is never one this scan could have found.
  async looksAt(root: string, path: string): Promise<boolean> {
    const [folder, scanned] = await Promise.all([this.realOf(dirname(path)), this.realOf(root)]);
    return folder === scanned;
  }

  private isFolder(path: string): Promise<boolean> {
    return stat(path).then(
      (entry) => entry.isDirectory(),
      () => false,
    );
  }

  private realOf(path: string): Promise<string> {
    return realpath(path).catch(() => resolve(path));
  }

  // The branch the work of a repository starts from: the default branch its remote names
  // (origin/HEAD), else the first of BASE_BRANCH_CANDIDATES its remote has, else none. Read from the
  // clone, with no network: a clone made by `git clone` knows origin/HEAD.
  async baseBranchOf(path: string): Promise<string | null> {
    const head = await this.git(path, ['symbolic-ref', '--short', 'refs/remotes/origin/HEAD']);
    const named = head.code === 0 ? head.stdout.trim().replace(/^origin\//, '') : '';
    if (named) {
      return named;
    }
    for (const candidate of BASE_BRANCH_CANDIDATES) {
      const found = await this.git(path, [
        'rev-parse',
        '--verify',
        '--quiet',
        this.gitUtils.remoteRef(candidate),
      ]);
      if (found.code === 0) {
        return candidate;
      }
    }
    return null;
  }

  private git(path: string, args: string[]) {
    return this.gitUtils.run(['-C', path, ...args], { timeoutMs: GIT_REMOTE_TIMEOUT_MS });
  }

  // A folder whose `.git` it cannot read is none: a listing passes it over (RealPathUtils.isClone).
  private async repositoryAt(path: string): Promise<ScannedRepository | null> {
    if (!(await this.paths.isClone(path).catch(() => false))) {
      return null;
    }
    // The remote as the clone configures it, never what the person's `insteadOf` rules make of it: a
    // rule of their ~/.gitconfig (git@bitbucket.org: read as git@ssh.bitbucket.org:) says how git
    // connects, not which repository the clone is. The hosts a session may not reach are read after
    // the rules (CloneRemotesUtils).
    const remote = await this.git(path, ['config', '--get', 'remote.origin.url']);
    // Its credentials never leave the machine: git's answer is read without them.
    const remoteUrl = listedRemoteUrlSchema.parse(remote.code === 0 ? remote.stdout.trim() : null);
    return { name: basename(path), path, remoteUrl };
  }
}

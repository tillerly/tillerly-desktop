import { Injectable } from '@nestjs/common';
import type { ExecResult } from '../../common/common.interface';
import { GitUtils } from '../../projects/utils/git.utils';
import { WORKTREE_GIT_TIMEOUT_MS } from '../worktrees.constants';
import type { WorktreeGitState } from '../worktrees.interface';

// git on the Runner's worktrees, within WORKTREE_GIT_TIMEOUT_MS each, as GitUtils runs it (without the
// Runner's GIT_* variables, MANAGED_GIT_CONFIG): what every layout reads of a worktree.
@Injectable()
export class WorktreeGitUtils {
  constructor(private readonly gitUtils: GitUtils) {}

  run(args: string[], signal: AbortSignal): Promise<ExecResult> {
    return this.gitUtils.run(args, { timeoutMs: WORKTREE_GIT_TIMEOUT_MS, signal });
  }

  // git's first line of a command that failed, in its words.
  reasonOf(result: ExecResult): string {
    return this.gitUtils.reasonOf(result);
  }

  // What git says of a worktree, read where `at` says: its branch, when its last commit was made, its
  // changes not committed — its submodules never entered —, and its commits on no branch of the remote,
  // as last fetched: the listing fetches nothing. A command that fails says nothing.
  async stateOf(at: readonly string[], signal: AbortSignal): Promise<WorktreeGitState> {
    const branch = await this.run([...at, 'symbolic-ref', '--short', '--quiet', 'HEAD'], signal);
    const changed = await this.run([...at, 'log', '-1', '--format=%cI'], signal);
    const status = await this.run(
      [...at, '--no-optional-locks', 'status', '--porcelain', '--ignore-submodules=all'],
      signal,
    );
    const ahead = await this.run(
      [...at, 'rev-list', '--count', 'HEAD', '--not', '--remotes'],
      signal,
    );
    const changedAt = changed.code === 0 ? new Date(changed.stdout.trim()) : null;
    const uncommitted = status.code === 0 ? status.stdout.trim() !== '' : null;
    const notPushed = ahead.code === 0 ? Number(ahead.stdout.trim()) : null;
    return {
      branch: branch.code === 0 ? branch.stdout.trim() : null,
      changedAt: changedAt && !Number.isNaN(changedAt.getTime()) ? changedAt.toISOString() : null,
      uncommitted,
      notPushed,
      unread: uncommitted === null || notPushed === null ? 'git' : null,
    };
  }
}

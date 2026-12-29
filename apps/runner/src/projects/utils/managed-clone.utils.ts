import { Injectable } from '@nestjs/common';
import { mkdir, rename, rm, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { ExecResult } from '../../common/common.interface';
import {
  CLONE_TIMEOUT_MS,
  FETCH_TIMEOUT_MS,
  GIT_REMOTE_TIMEOUT_MS,
  MANAGED_GIT_CONFIG,
} from '../projects.constants';
import type { ClonePlace, CloneGitRun } from '../projects.interface';
import { GitUtils } from './git.utils';

// The git of the Runner's own clones (D83), run by the Runner itself, with the git login of the
// project's account — the SSH key it names, else the machine's (GitUtils.loginOf):
// clone, fetch, and the working tree moved to the tip of a branch. Never a shell, and never an
// argument git could read as an option: the URL and the branch were parsed by the job's schema
// (CLONE_URL, BASE_BRANCH_NAME), the URL comes after `--`, and the branch is named by its full ref.
// Every command runs through GitUtils, with MANAGED_GIT_CONFIG: no repository by an `ext::` command or
// a local path, none of the clone's hooks, no fsmonitor, no submodule, no maintenance started in the
// middle of a session; and with the Runner's whole environment, which the machine's git login needs.
@Injectable()
export class ManagedCloneUtils {
  // What every command runs with: a test of a code host on this disk lets git read a local path.
  protected readonly settings: readonly string[] = MANAGED_GIT_CONFIG;

  constructor(private readonly gitUtils: GitUtils) {}

  // Whether a clone is at that path already: anything there but nothing at all counts as one, so that
  // a folder that cannot be read is fetched and refused, never cloned over.
  async exists(path: string): Promise<boolean> {
    return stat(join(path, '.git')).then(
      () => true,
      (error: NodeJS.ErrnoException) => error.code !== 'ENOENT',
    );
  }

  // Clones the repository in a folder of its own (under <clonesDir>/.partial), then moves it in place:
  // a clone stopped half-way — a cancel, the Runner's end — is never taken for one, and what a failed
  // clone left is that folder only. The path itself is never removed.
  async clone(
    cloneUrl: string,
    { path, partial }: ClonePlace,
    sshKeyPath: string | null,
    signal: AbortSignal,
  ): Promise<ExecResult> {
    await rm(partial, { recursive: true, force: true });
    await mkdir(dirname(partial), { recursive: true });
    const cloned = await this.git(['clone', '--quiet', '--', cloneUrl, partial], {
      timeoutMs: CLONE_TIMEOUT_MS,
      signal,
      sshKeyPath,
    });
    const placed = await (cloned.code === 0 ? this.place(partial, path) : Promise.resolve(cloned));
    await rm(partial, { recursive: true, force: true });
    return placed;
  }

  // Fetches the clone, and reads its remote's default branch again: one renamed is followed.
  async fetch(path: string, sshKeyPath: string | null, signal: AbortSignal): Promise<ExecResult> {
    const fetched = await this.git(['-C', path, 'fetch', '--quiet', '--prune', 'origin'], {
      timeoutMs: FETCH_TIMEOUT_MS,
      signal,
      sshKeyPath,
    });
    return fetched.code === 0
      ? this.git(['-C', path, 'remote', 'set-head', 'origin', '--auto'], {
          timeoutMs: FETCH_TIMEOUT_MS,
          signal,
          sshKeyPath,
        })
      : fetched;
  }

  // Its working tree at the tip of the branch on the remote, detached: what was fetched last. With no
  // branch named, the remote's default one. With the account's login too: a checkout may download
  // what LFS keeps on the code host.
  follow(
    path: string,
    branch: string | null,
    sshKeyPath: string | null,
    signal: AbortSignal,
  ): Promise<ExecResult> {
    return this.git(
      ['-C', path, 'checkout', '--quiet', '--force', '--detach', this.gitUtils.remoteRef(branch)],
      { timeoutMs: GIT_REMOTE_TIMEOUT_MS, signal, sshKeyPath },
    );
  }

  private async place(partial: string, path: string): Promise<ExecResult> {
    await mkdir(dirname(path), { recursive: true });
    return rename(partial, path).then(
      (): ExecResult => ({ code: 0, stdout: '', stderr: '' }),
      (error: Error): ExecResult => ({ code: 1, stdout: '', stderr: error.message }),
    );
  }

  private git(args: string[], { timeoutMs, signal, sshKeyPath }: CloneGitRun): Promise<ExecResult> {
    return this.gitUtils.run(args, {
      timeoutMs,
      signal,
      settings: this.settings,
      env: this.gitUtils.loginOf(sshKeyPath),
    });
  }
}

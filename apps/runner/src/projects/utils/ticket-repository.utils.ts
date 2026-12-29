import { Injectable } from '@nestjs/common';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { assertNoRefusal } from '../../common/assert';
import type { ExecResult } from '../../common/common.interface';
import {
  MANAGED_GIT_CONFIG,
  PUSH_TIMEOUT_MS,
  TICKET_CONFIG_DRAFT,
  TICKET_FETCH_REFSPEC,
  TICKET_FILESYSTEM_SETTINGS,
  TICKET_FROM_CLONE,
  TICKET_GIT_TIMEOUT_MS,
  TICKET_NO_PUSH_URL,
  TICKET_PARTIAL_GIT_DATA,
  TICKET_PARTIAL_WORKTREE,
} from '../projects.constants';
import { TicketRepositoryNotMade } from '../projects.errors';
import type { TicketGitRun, TicketPlace, TicketRepositoryAt } from '../projects.interface';
import { GitUtils } from './git.utils';
import { RealPathUtils } from './real-path.utils';

// The git of a ticket's repository (D86), run by the Runner itself for the tools of a resolver's
// session: made beside the clone, its git data borrowing the clone's objects; the commit at the head
// of its branch; that commit pushed from the clone; the whole removed. The session's own git runs in
// its sandbox, where the ticket's `config`, `hooks` and `commondir` are denied: the Runner writes them
// again before it runs git there — a session that did not hold the ticket could have written them —,
// and never runs git in it otherwise. Never a shell, never an argument git could read as an option:
// the paths are absolute, the branch is a ticket's (`ticketBranchSchema`) named by its full ref,
// the commit is the one git answered. Its git never reads the Runner's own `GIT_*` variables, but the
// push, which the machine's git login needs.
@Injectable()
export class TicketRepositoryUtils {
  // What every command runs with: a test of a code host on this disk lets git read a local path.
  protected readonly settings: readonly string[] = MANAGED_GIT_CONFIG;

  constructor(
    private readonly gitUtils: GitUtils,
    private readonly paths: RealPathUtils,
  ) {}

  // The repository of the ticket, ready for its session: its configuration and hooks written again
  // when it is there, else made — on its branch, from that branch on the code host when the clone
  // fetched one, else from the base branch. What it was made from; null when it was there.
  async ready(place: TicketPlace, signal: AbortSignal): Promise<string | null> {
    return (await this.exists(place)) ? this.configured(place, signal) : this.made(place, signal);
  }

  // The tip of a branch of the code host as the clone last fetched it — with no branch named, the
  // remote's default one —; null when the clone has none.
  async remoteTip(
    clone: string,
    branch: string | null,
    signal: AbortSignal,
  ): Promise<string | null> {
    const tip = await this.git(
      [
        '-C',
        clone,
        'rev-parse',
        '--verify',
        '--quiet',
        `${this.gitUtils.remoteRef(branch)}^{commit}`,
      ],
      { signal },
    );
    return tip.code === 0 ? tip.stdout.trim() : null;
  }

  // Writes the repository's configuration and hooks again when it is there, then reads the commit at
  // the head of the ticket's branch; null when it has no repository, or its branch no commit.
  async reconfiguredHead(place: TicketPlace, signal: AbortSignal): Promise<string | null> {
    return (await this.exists(place)) ? this.headOf(place, signal) : null;
  }

  // Pushes the commit to the code host as the ticket's branch: from the clone, with its remote and the
  // git login of the project's account — its SSH key, else the machine's (D22, GitUtils.loginOf) —,
  // the ticket's objects borrowed (GIT_ALTERNATE_OBJECT_DIRECTORIES: its environment is the Runner's,
  // which that login needs, and this one more), no hook, never forced — a branch the code host moved
  // meanwhile is refused by it. No ref of the clone is written but its
  // remote-tracking branch.
  push(place: TicketPlace, commit: string, signal: AbortSignal): Promise<ExecResult> {
    return this.git(
      [
        '-C',
        place.clone,
        'push',
        '--quiet',
        '--no-verify',
        'origin',
        `${commit}:refs/heads/${place.branch}`,
      ],
      {
        signal,
        timeoutMs: PUSH_TIMEOUT_MS,
        env: this.gitUtils.loginOf(place.sshKeyPath, {
          GIT_ALTERNATE_OBJECT_DIRECTORIES: join(place.gitData, 'objects'),
        }),
      },
    );
  }

  // Writes the repository's configuration and hooks again when it is there whole, and says whether it
  // is: the listing of the Runner's worktrees runs git in it after, never before.
  async reconfiguredIfPresent(place: TicketRepositoryAt, signal: AbortSignal): Promise<boolean> {
    const exists = await this.exists(place);
    await (exists ? this.configure(place, place.gitData, signal) : Promise.resolve());
    return exists;
  }

  // The ticket's worktree and its git data, deleted: its branch, its commits not pushed, everything.
  // A link in the worktree's place is removed, never followed.
  async remove(place: TicketRepositoryAt): Promise<void> {
    await Promise.all(
      [place.worktree, place.gitData, place.partial].map((path) =>
        rm(path, { recursive: true, force: true }),
      ),
    );
  }

  // Whether the repository is there whole (RealPathUtils.isTicketRepository). Half of one — an open
  // stopped half-way — is not, and is made again.
  private exists(place: TicketRepositoryAt): Promise<boolean> {
    return this.paths.isTicketRepository(place);
  }

  private async configured(place: TicketPlace, signal: AbortSignal): Promise<null> {
    await this.configure(place, place.gitData, signal);
    return null;
  }

  private async headOf(place: TicketPlace, signal: AbortSignal): Promise<string | null> {
    await this.configure(place, place.gitData, signal);
    const head = await this.git(
      [
        `--git-dir=${place.gitData}`,
        'rev-parse',
        '--verify',
        '--quiet',
        `refs/heads/${place.branch}^{commit}`,
      ],
      { signal },
    );
    return head.code === 0 ? head.stdout.trim() : null;
  }

  // Makes the repository in a folder the session's sandbox denies (`partial`): its git data borrowing
  // the objects of the clone, its configuration the Runner's, the clone's remote-tracking branches
  // fetched into it, its worktree on the ticket's branch, which tracks nothing. Then both are moved in
  // place, the worktree told where its git data is: nothing the Runner's git reads while it makes them
  // is the session's — a `commondir` naming another configuration, a line added to its configuration
  // meanwhile —, and a link a command put in either place is replaced, never
  // followed; a place a command filled again refuses the move. What it started from.
  private async made(place: TicketPlace, signal: AbortSignal): Promise<string> {
    await this.remove(place);
    const gitData = join(place.partial, TICKET_PARTIAL_GIT_DATA);
    const worktree = join(place.partial, TICKET_PARTIAL_WORKTREE);
    await mkdir(place.partial, { recursive: true });
    await this.run(
      ['init', '--quiet', '--template=', `--separate-git-dir=${gitData}`, worktree],
      signal,
    );
    await this.configure(place, gitData, signal);
    const objects = join(await this.commonDirOf(place.clone, signal), 'objects');
    await mkdir(join(gitData, 'objects', 'info'), { recursive: true });
    await writeFile(join(gitData, 'objects', 'info', 'alternates'), `${objects}\n`);
    await this.run(
      [`--git-dir=${gitData}`].concat(TICKET_FROM_CLONE, ['fetch', '--quiet', 'origin']),
      signal,
    );
    const start = this.gitUtils.remoteRef(
      (await this.remoteTip(place.clone, place.branch, signal)) ? place.branch : place.baseBranch,
    );
    await this.run(
      ['-C', worktree, 'checkout', '--quiet', '--no-track', '-B', place.branch, start],
      signal,
    );
    await writeFile(join(worktree, '.git'), `gitdir: ${place.gitData}\n`);
    await mkdir(dirname(place.gitData), { recursive: true });
    await this.moved(gitData, place.gitData);
    await this.moved(worktree, place.worktree);
    await rm(place.partial, { recursive: true, force: true });
    return start;
  }

  // A folder moved to its place: what a command put there is removed, never followed.
  private async moved(from: string, to: string): Promise<void> {
    await rm(to, { recursive: true, force: true });
    await rename(from, to);
  }

  // Writes its configuration from nothing — beside, in the folder the sandbox denies, then put in
  // place —, empties its hooks and removes a `commondir`: its remote is the clone, fetching the clone's
  // remote-tracking branches, with no push URL — the Runner pushes (push_branch). The clone's settings
  // of the filesystem both are on are kept.
  private async configure(
    place: TicketRepositoryAt,
    gitData: string,
    signal: AbortSignal,
  ): Promise<void> {
    const draft = join(place.partial, TICKET_CONFIG_DRAFT);
    await mkdir(place.partial, { recursive: true });
    await rm(draft, { force: true });
    const settings = [
      [
        ['core.repositoryformatversion', '0'],
        ['core.bare', 'false'],
        ['core.logallrefupdates', 'true'],
      ],
      await this.filesystemSettingsOf(place.clone, signal),
      [
        ['remote.origin.url', place.clone],
        ['remote.origin.fetch', TICKET_FETCH_REFSPEC],
        ['remote.origin.pushurl', TICKET_NO_PUSH_URL],
      ],
    ].flat();
    for (const [key, value] of settings) {
      await this.run(['config', '--file', draft, key, value], signal);
    }
    await rename(draft, join(gitData, 'config'));
    await rm(join(gitData, 'commondir'), { force: true });
    await rm(join(gitData, 'hooks'), { recursive: true, force: true });
    await mkdir(join(gitData, 'hooks'));
  }

  // The settings of the clone that say what its filesystem does (case-insensitive, on macOS): the
  // ticket's repository is beside it, on the same disk.
  private async filesystemSettingsOf(clone: string, signal: AbortSignal): Promise<string[][]> {
    const read = await Promise.all(
      TICKET_FILESYSTEM_SETTINGS.map((key) =>
        this.git(['-C', clone, 'config', '--get', key], { signal }),
      ),
    );
    return TICKET_FILESYSTEM_SETTINGS.flatMap((key, index) =>
      read[index].code === 0 ? [[key, read[index].stdout.trim()]] : [],
    );
  }

  // Where the clone keeps its objects: its own .git, or the one a worktree of it shares.
  private async commonDirOf(clone: string, signal: AbortSignal): Promise<string> {
    const found = await this.run(
      ['-C', clone, 'rev-parse', '--path-format=absolute', '--git-common-dir'],
      signal,
    );
    return found.stdout.trim();
  }

  // A command the repository is not ready without: its failure, in git's words, refuses the open.
  private async run(args: string[], signal: AbortSignal): Promise<ExecResult> {
    const result = await this.git(args, { signal });
    assertNoRefusal(
      result.code === 0 ? null : new TicketRepositoryNotMade(this.gitUtils.reasonOf(result)),
    );
    return result;
  }

  private git(
    args: string[],
    { signal, timeoutMs = TICKET_GIT_TIMEOUT_MS, env }: TicketGitRun,
  ): Promise<ExecResult> {
    return this.gitUtils.run(args, { timeoutMs, signal, settings: this.settings, env });
  }
}

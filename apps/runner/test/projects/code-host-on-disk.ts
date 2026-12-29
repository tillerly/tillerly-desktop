import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ProcessUtils } from '../../src/common/utils/process.utils';
import { MANAGED_GIT_CONFIG } from '../../src/projects/projects.constants';
import type { TicketPlace } from '../../src/projects/projects.interface';
import { ManagedCloneUtils } from '../../src/projects/utils/managed-clone.utils';
import { TicketRepositoryUtils } from '../../src/projects/utils/ticket-repository.utils';
import { gitUtils, processUtils } from '../common/runner-utils';
import { RealPathUtils } from '../../src/projects/utils/real-path.utils';
import { FileFailureUtils } from '../../src/common/utils/file-failure.utils';

// A code host on this disk, for the tests of a ticket's repository (D86): a bare repository, its base
// branch `develop` holding one commit of `cart.txt`, a working copy that pushes to it as a teammate
// would, and the member's clone of it, whose `origin` is the bare folder; the tickets' repositories in
// the folder of slot 1.
//
// `git` is the tests' own git, with a name and an email to commit with.
export const git = (args: string[], cwd?: string): string =>
  execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com'].concat(args), {
    cwd,
    stdio: 'pipe',
  }).toString();

// What the Runner's git may not do but here: read a repository through a local path.
const ON_DISK = MANAGED_GIT_CONFIG.filter((setting) => setting !== 'protocol.file.allow=never');

export class TicketRepositoriesOnDisk extends TicketRepositoryUtils {
  protected readonly settings = ON_DISK;

  constructor(processes: ProcessUtils = processUtils()) {
    super(gitUtils(processes), new RealPathUtils(new FileFailureUtils()));
  }
}

export class ClonesOnDisk extends ManagedCloneUtils {
  protected readonly settings = ON_DISK;

  constructor() {
    super(gitUtils());
  }
}

export interface CodeHostOnDisk {
  remote: string;
  teammate: string;
  clone: string;
  slotDir: string;
  // A commit a teammate pushes to a branch of the code host.
  push: (branch: string, text: string) => void;
  // The tip of a branch on the code host; null when it has none.
  tipOf: (branch: string) => string | null;
  // Where a ticket of the session has its repository, beside the clone; its project's account naming
  // an SSH key, or none.
  placeOf: (key: string, branch: string, sshKeyPath?: string | null) => TicketPlace;
}

export const codeHostOnDisk = (base: string): CodeHostOnDisk => {
  const remote = join(base, 'host', 'checkout.git');
  const teammate = join(base, 'host', 'checkout-work');
  const clone = join(base, 'repos', 'checkout');
  const slotDir = join(base, 'repos', 'checkout.tickets', 'slot-1');
  git(['init', '-q', '--bare', '--initial-branch=develop', remote]);
  git(['clone', '-q', remote, teammate]);
  const push = (branch: string, text: string) => {
    git(['checkout', '-q', '-B', branch], teammate);
    writeFileSync(join(teammate, 'cart.txt'), text);
    git(['add', '.'], teammate);
    git(['commit', '-q', '-m', text], teammate);
    git(['push', '-q', 'origin', `HEAD:refs/heads/${branch}`], teammate);
  };
  push('develop', 'one');
  git(['clone', '-q', remote, clone]);
  return {
    remote,
    teammate,
    clone,
    slotDir,
    push,
    tipOf: (branch) => {
      try {
        return git([
          '--git-dir',
          remote,
          'rev-parse',
          '--verify',
          '--quiet',
          `refs/heads/${branch}`,
        ]).trim();
      } catch {
        return null;
      }
    },
    placeOf: (key, branch, sshKeyPath = null) => ({
      key,
      branch,
      clone,
      baseBranch: 'develop',
      sshKeyPath,
      worktree: join(slotDir, key),
      gitData: join(slotDir, '.git-data', key),
      partial: join(slotDir, '.partial', key),
    }),
  };
};

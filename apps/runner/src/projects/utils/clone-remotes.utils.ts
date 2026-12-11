import { Injectable } from '@nestjs/common';
import { SANDBOX_HOST } from '../../protocol/runs/remote-runner/remote-runner.constants';
import { GIT_REMOTE_TIMEOUT_MS } from '../projects.constants';
import { GitRemoteUtils } from './git-remote.utils';
import { GitUtils } from './git.utils';

// The hosts of the remotes of the clones a session works from (D176): the Runner reads them
// itself, so that a session never reaches the code host of its own clones whatever the job's hosts
// say. Every remote, fetch and push, as git writes it after its `insteadOf` rules; a folder used as a
// remote, or a clone git cannot read, has none.
@Injectable()
export class CloneRemotesUtils {
  constructor(
    private readonly git: GitUtils,
    private readonly remotes: GitRemoteUtils,
  ) {}

  async hostsOf(clones: readonly string[]): Promise<string[]> {
    const listed = await Promise.all(
      clones.map((clone) =>
        this.git.run(['-C', clone, 'remote', '-v'], { timeoutMs: GIT_REMOTE_TIMEOUT_MS }),
      ),
    );
    const hosts = listed
      .filter(({ code }) => code === 0)
      .flatMap(({ stdout }) => stdout.split('\n'))
      .map((line) => line.split(/\s+/)[1] ?? '')
      .map((url) => this.remotes.hostOf(url))
      .filter((host): host is string => host !== null && SANDBOX_HOST.test(host));
    return Array.from(new Set(hosts));
  }
}

import { Injectable } from '@nestjs/common';
import { homedir } from 'node:os';
import { TextUtils } from '../../common/utils/text.utils';
import type { ExecResult } from '../../common/common.interface';
import { EnvironmentUtils } from '../../common/utils/environment.utils';
import { ProcessUtils } from '../../common/utils/process.utils';
import {
  GIT_ENVIRONMENT_PREFIX,
  GIT_FAILED,
  GIT_REPOSITORY_VARIABLES,
  MANAGED_GIT_CONFIG,
  SSH_COMMAND,
  SSH_HOME_PREFIX,
  SSH_IDENTITY_OPTIONS,
} from '../projects.constants';
import type { GitRun } from '../projects.interface';

// Every git the Runner runs, through one door: never a shell, an argument array; always a
// timeout; MANAGED_GIT_CONFIG before the arguments — no repository by an `ext::` command or a local
// path, none of a clone's hooks nor its fsmonitor, no submodule, no maintenance —; and, unless the
// machine's git login is needed (a clone, a fetch, a push), none of the Runner's own `GIT_*`
// variables: a `GIT_DIR` a hook or an IDE task exported would make every folder one repository. With
// the login too, what names another repository is left out.
// HOME and PATH stay, and with them the member's own git configuration.
@Injectable()
export class GitUtils {
  constructor(
    private readonly processes: ProcessUtils,
    private readonly environment: EnvironmentUtils,
    private readonly text: TextUtils,
  ) {}

  // Never rejects: a failure is a non-zero code, its timeout and its signal stop it.
  run(
    args: readonly string[],
    { timeoutMs, signal, settings = MANAGED_GIT_CONFIG, env = this.readOnly() }: GitRun,
  ): Promise<ExecResult> {
    return this.processes.execFile({
      file: 'git',
      args: settings.flatMap((setting) => ['-c', setting]).concat(args),
      timeoutMs,
      signal,
      env,
    });
  }

  // The environment of a git that reads or writes a repository it is named: the Runner's own, without
  // what would point git at another repository, configuration or work tree.
  readOnly(): NodeJS.ProcessEnv {
    return this.environment.without(process.env, { prefixes: [GIT_ENVIRONMENT_PREFIX] });
  }

  // The environment of a git that reaches the code host with the machine's git login: the Runner's
  // own — an SSH command or an askpass it names —, without what would point git at another repository
  // (GIT_REPOSITORY_VARIABLES), and what the command adds.
  withLogin(added: NodeJS.ProcessEnv = {}): NodeJS.ProcessEnv {
    const own = this.environment.without(process.env, { names: GIT_REPOSITORY_VARIABLES });
    return Object.fromEntries(Object.entries(own).concat(Object.entries(added)));
  }

  // The git login of a project's account: its SSH key when it names one, the machine's otherwise (D83),
  // with what the command adds. The key's path was read by the job's schema (SSH_KEY_PATH): no space,
  // no quote, nothing a shell reads.
  loginOf(sshKeyPath: string | null, added: NodeJS.ProcessEnv = {}): NodeJS.ProcessEnv {
    if (sshKeyPath === null) return this.withLogin(added);
    return this.withLogin(
      Object.fromEntries(
        Object.entries(added).concat([['GIT_SSH_COMMAND', this.sshCommandOf(sshKeyPath)]]),
      ),
    );
  }

  // A branch of the code host as a clone last fetched it, by its full ref — never an argument git
  // could read as an option —; with no branch named, the remote's default one.
  remoteRef(branch: string | null): string {
    return `refs/remotes/origin/${branch ?? 'HEAD'}`;
  }

  // Why git failed, in its own words: its first line that says something — quiet, it prints no
  // progress before it.
  reasonOf({ stderr }: ExecResult): string {
    return this.text.firstLine(stderr) || GIT_FAILED;
  }

  // `ssh -i '<the key>' -o IdentitiesOnly=yes`, its `~/` read from the home folder, its path quoted.
  private sshCommandOf(sshKeyPath: string): string {
    const key = sshKeyPath.replace(SSH_HOME_PREFIX, `${homedir()}/`);
    return [SSH_COMMAND, '-i', `'${key}'`].concat(SSH_IDENTITY_OPTIONS).join(' ');
  }
}

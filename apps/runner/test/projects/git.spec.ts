import { homedir } from 'node:os';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import type { ExecOptions, ExecResult } from '../../src/common/common.interface';
import { PauseUtils } from '../../src/common/utils/pause.utils';
import { ProcessUtils } from '../../src/common/utils/process.utils';
import { MANAGED_GIT_CONFIG } from '../../src/projects/projects.constants';
import { gitUtils } from '../common/runner-utils';

// GitUtils, the one door of every git the Runner runs, driven with the machine's processes
// recorded: MANAGED_GIT_CONFIG before the arguments, a timeout and none of the Runner's GIT_*
// variables; for a command that needs the git login, the environment less what names another
// repository; a project's login, the SSH key its account names over the machine's; a branch's
// remote ref, and a failure's reason.

// The machine's processes, recorded: what git was asked, with what environment.
class RecordedProcesses extends ProcessUtils {
  readonly calls: ExecOptions[] = [];

  constructor() {
    super(new PauseUtils());
  }

  execFile(options: ExecOptions): Promise<ExecResult> {
    this.calls.push(options);
    return Promise.resolve({ code: 0, stdout: '', stderr: '' });
  }
}

const exported = ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_SSH_COMMAND'];

beforeEach(() => {
  exported.forEach((name) => (process.env[name] = `/elsewhere/${name}`));
});

afterEach(() => {
  exported.forEach((name) => delete process.env[name]);
});

describe('GitUtils: every git of the Runner, through one door', () => {
  test('Given a command, when it runs, then git takes MANAGED_GIT_CONFIG before its arguments, its timeout, and none of the Runner’s GIT_* variables', async () => {
    const processes = new RecordedProcesses();

    await gitUtils(processes).run(['-C', '/repos/checkout', 'ls-files'], { timeoutMs: 1_000 });

    const [call] = processes.calls;
    expect(call.file).toBe('git');
    expect(call.args).toStrictEqual(
      MANAGED_GIT_CONFIG.flatMap((setting) => ['-c', setting]).concat([
        '-C',
        '/repos/checkout',
        'ls-files',
      ]),
    );
    expect(call.timeoutMs).toBe(1_000);
    expect(Object.keys(call.env ?? {}).filter((name) => name.startsWith('GIT_'))).toStrictEqual([]);
    expect(call.env?.PATH).toBe(process.env.PATH);
  });

  test('Given a command that reaches the code host, when it runs with the login, then it has the Runner’s environment and what it adds, without what names another repository', async () => {
    const processes = new RecordedProcesses();
    const git = gitUtils(processes);

    await git.run(['push'], {
      timeoutMs: 1_000,
      env: git.withLogin({ GIT_ALTERNATE_OBJECT_DIRECTORIES: '/objects' }),
    });

    const env = processes.calls[0]?.env ?? {};
    expect(env).toMatchObject({
      PATH: process.env.PATH,
      GIT_SSH_COMMAND: '/elsewhere/GIT_SSH_COMMAND',
      GIT_ALTERNATE_OBJECT_DIRECTORIES: '/objects',
    });
    expect(env).not.toHaveProperty('GIT_DIR');
    expect(env).not.toHaveProperty('GIT_WORK_TREE');
  });

  test('Given a project whose account names no SSH key, when its login is asked, then it is the machine’s, as withLogin gives it: no SSH command of the Runner’s', () => {
    const git = gitUtils();

    expect(git.loginOf(null)).toStrictEqual(git.withLogin());
    expect(git.loginOf(null, { GIT_ALTERNATE_OBJECT_DIRECTORIES: '/objects' })).toStrictEqual(
      git.withLogin({ GIT_ALTERNATE_OBJECT_DIRECTORIES: '/objects' }),
    );
  });

  test.each([
    ['under the home folder', '~/.ssh/id_work', `${homedir()}/.ssh/id_work`],
    ['absolute', '/keys/id_work', '/keys/id_work'],
  ])(
    'Given a project whose account names its SSH key %s, when its login is asked, then git runs ssh with that key only, quoted, over the machine’s own SSH command, with what the command adds',
    (_, sshKeyPath, key) => {
      const env = gitUtils().loginOf(sshKeyPath, { GIT_ALTERNATE_OBJECT_DIRECTORIES: '/objects' });

      expect(env).toMatchObject({
        PATH: process.env.PATH,
        GIT_SSH_COMMAND: `ssh -i '${key}' -o IdentitiesOnly=yes`,
        GIT_ALTERNATE_OBJECT_DIRECTORIES: '/objects',
      });
      expect(env).not.toHaveProperty('GIT_DIR');
    },
  );

  test('Given a branch or none, when its remote ref is asked, then it is the full ref of the remote-tracking branch, the default one with none', () => {
    const git = gitUtils();

    expect(git.remoteRef('fix/PAY-1')).toBe('refs/remotes/origin/fix/PAY-1');
    expect(git.remoteRef(null)).toBe('refs/remotes/origin/HEAD');
  });

  test('Given a failure, when its reason is asked, then it is git’s first line that says something', () => {
    const git = gitUtils();

    expect(
      git.reasonOf({
        code: 128,
        stdout: '',
        stderr:
          '\nssh: Could not resolve hostname bitbucket.org\nfatal: Could not read from remote repository.\n',
      }),
    ).toBe('ssh: Could not resolve hostname bitbucket.org');
    expect(git.reasonOf({ code: 1, stdout: '', stderr: '' })).toBe('git failed');
  });
});

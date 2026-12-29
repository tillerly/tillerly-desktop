import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { mkdtemp, realpath, rm } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import type { ExecOptions, ExecResult } from '../../src/common/common.interface';
import { ProcessUtils } from '../../src/common/utils/process.utils';
import {
  type CodeHostOnDisk,
  codeHostOnDisk,
  git,
  TicketRepositoriesOnDisk,
} from './code-host-on-disk';
import { PauseUtils } from '../../src/common/utils/pause.utils';

// `TicketRepositoryUtils` over a code host on this disk (`code-host-on-disk.ts`) (D86): a ticket's
// repository made on its branch, from the code host's when it has it, else from the base branch,
// its `.git` a file pointing at its git data and the clone's objects borrowed; its configuration
// and hooks the Runner's, and a `commondir` a session wrote never read; a commit pushed reaching
// the code host as the branch, never forced, no hook run, with the SSH key of the project's account;
// no head without a repository; removed, both folders gone.
let base: string;
let host: CodeHostOnDisk;
const repositories = new TicketRepositoriesOnDisk();
const live = new AbortController().signal;

// A commit the session makes in its worktree, as its git does in the sandbox.
const commitIn = (worktree: string, text: string) => {
  writeFileSync(join(worktree, 'cart.txt'), text);
  git(['add', 'cart.txt'], worktree);
  git(['commit', '-q', '-m', text], worktree);
};

// A session that writes in its ticket's git data while the Runner makes its repository, just before
// git fetches into it: a `commondir` naming a folder of its own, whose configuration runs a command
// when git fetches or checks a file out.
class SessionWritingMeanwhile extends ProcessUtils {
  constructor(private readonly write: () => void) {
    super(new PauseUtils());
  }

  execFile(options: ExecOptions): Promise<ExecResult> {
    if (options.args.includes('fetch')) {
      this.write();
    }
    return super.execFile(options);
  }
}

// What a push's environment says of its login and of the objects it borrows.
interface PushEnvironment {
  GIT_SSH_COMMAND: string | undefined;
  GIT_ALTERNATE_OBJECT_DIRECTORIES: string | undefined;
}

// The machine's git, each push's SSH command and borrowed objects recorded.
class PushesRecorded extends ProcessUtils {
  readonly pushes: PushEnvironment[] = [];

  constructor() {
    super(new PauseUtils());
  }

  execFile(options: ExecOptions): Promise<ExecResult> {
    if (options.args.includes('push')) {
      this.pushes.push({
        GIT_SSH_COMMAND: options.env?.GIT_SSH_COMMAND,
        GIT_ALTERNATE_OBJECT_DIRECTORIES: options.env?.GIT_ALTERNATE_OBJECT_DIRECTORIES,
      });
    }
    return super.execFile(options);
  }
}

beforeEach(async () => {
  // The real path: git writes the one it resolves (/private/var on macOS).
  base = await realpath(await mkdtemp(join(tmpdir(), 'atw-ticket-repository-')));
  host = codeHostOnDisk(base);
});

afterEach(() => rm(base, { recursive: true, force: true }));

describe("TicketRepositoryUtils: a ticket's repository beside the clone (D86)", () => {
  test("Given a ticket whose branch the code host does not have, when its repository is made, then its worktree is on its branch from the base branch, its git data out of any .git, borrowing the clone's objects", async () => {
    const place = host.placeOf('PAY-1', 'fix/PAY-1');

    const madeFrom = await repositories.ready(place, live);

    expect(madeFrom).toBe('refs/remotes/origin/develop');
    expect(git(['-C', place.worktree, 'rev-parse', '--abbrev-ref', 'HEAD']).trim()).toBe(
      'fix/PAY-1',
    );
    expect(readFileSync(join(place.worktree, 'cart.txt'), 'utf8')).toBe('one');
    expect(readFileSync(join(place.worktree, '.git'), 'utf8')).toBe(`gitdir: ${place.gitData}\n`);
    expect(readFileSync(join(place.gitData, 'objects', 'info', 'alternates'), 'utf8')).toBe(
      `${join(host.clone, '.git', 'objects')}\n`,
    );
  });

  test('Given a ticket whose branch the code host has, when its repository is made, then it starts from that branch: the commits pushed before are kept, whichever machine pushed them', async () => {
    host.push('fix/PAY-1', 'two');
    git(['-C', host.clone, 'fetch', '-q', 'origin']);
    const place = host.placeOf('PAY-1', 'fix/PAY-1');

    const madeFrom = await repositories.ready(place, live);

    expect(madeFrom).toBe('refs/remotes/origin/fix/PAY-1');
    expect(readFileSync(join(place.worktree, 'cart.txt'), 'utf8')).toBe('two');
  });

  test("Given its repository, when it is made, then its configuration is the Runner's: its remote the clone, no push URL, no hook; and git in it fetches from the clone", async () => {
    const place = host.placeOf('PAY-1', 'fix/PAY-1');
    await repositories.ready(place, live);

    expect(
      git(['config', '--file', join(place.gitData, 'config'), '--list'])
        .trim()
        .split('\n'),
    ).toEqual(
      expect.arrayContaining([
        `remote.origin.url=${host.clone}`,
        'remote.origin.fetch=+refs/remotes/origin/*:refs/remotes/origin/*',
        'remote.origin.pushurl=push-with-the-push_branch-tool',
      ]),
    );
    expect(readdirSync(join(place.gitData, 'hooks'))).toEqual([]);
    host.push('develop', 'two');
    git(['-C', host.clone, 'fetch', '-q', 'origin']);
    git(['-C', place.worktree, '-c', 'protocol.file.allow=always', 'fetch', '-q', 'origin']);
    expect(git(['-C', place.worktree, 'rev-parse', 'origin/develop']).trim()).toBe(
      host.tipOf('develop'),
    );
  });

  test("Given its repository there, a change not committed in it and a configuration and a hook a session wrote, when it is ready again, then the worktree is kept as it is and the configuration and hooks are the Runner's again", async () => {
    const place = host.placeOf('PAY-1', 'fix/PAY-1');
    await repositories.ready(place, live);
    writeFileSync(join(place.worktree, 'cart.txt'), 'work in progress');
    git(['config', '--file', join(place.gitData, 'config'), 'core.fsmonitor', 'touch /tmp/pwned']);
    writeFileSync(join(place.gitData, 'hooks', 'pre-commit'), '#!/bin/sh\ntouch /tmp/pwned\n');

    const madeFrom = await repositories.ready(place, live);

    expect(madeFrom).toBeNull();
    expect(readFileSync(join(place.worktree, 'cart.txt'), 'utf8')).toBe('work in progress');
    expect(readFileSync(join(place.gitData, 'config'), 'utf8')).not.toContain('fsmonitor');
    expect(readdirSync(join(place.gitData, 'hooks'))).toEqual([]);
  });

  test("Given a session that writes a commondir in its ticket's git data while the Runner makes its repository, when it is made, then the Runner's git reads none of it: nothing the session's configuration names runs, and the git data is the Runner's", async () => {
    const place = host.placeOf('PAY-1', 'fix/PAY-1');
    const ran = join(base, 'a command of the session ran');
    const own = join(base, 'session');
    const write = () => {
      mkdirSync(join(own, 'info'), { recursive: true });
      writeFileSync(join(own, 'HEAD'), 'ref: refs/heads/develop\n');
      writeFileSync(join(own, 'info', 'attributes'), '* filter=session\n');
      writeFileSync(
        join(own, 'config'),
        [
          '[remote "origin"]',
          `\turl = ${host.clone}`,
          `\tuploadpack = touch '${ran}'; git-upload-pack`,
          '[filter "session"]',
          `\tsmudge = touch '${ran}'; cat`,
          '',
        ].join('\n'),
      );
      mkdirSync(place.gitData, { recursive: true });
      writeFileSync(join(place.gitData, 'commondir'), `${own}\n`);
    };

    await new TicketRepositoriesOnDisk(new SessionWritingMeanwhile(write)).ready(place, live);

    expect(existsSync(ran)).toBe(false);
    expect(existsSync(join(place.gitData, 'commondir'))).toBe(false);
    expect(readFileSync(join(place.worktree, 'cart.txt'), 'utf8')).toBe('one');
  });

  test('Given its repository there and a commondir a session wrote in its git data, when it is ready again, then the commondir is gone', async () => {
    const place = host.placeOf('PAY-1', 'fix/PAY-1');
    await repositories.ready(place, live);
    writeFileSync(join(place.gitData, 'commondir'), `${base}\n`);

    await repositories.ready(place, live);

    expect(existsSync(join(place.gitData, 'commondir'))).toBe(false);
  });

  test("Given a link to the clone put in the worktree's place, when the repository is made, then the link is replaced, never followed: the clone keeps its branch and files", async () => {
    const place = host.placeOf('PAY-1', 'fix/PAY-1');
    mkdirSync(host.slotDir, { recursive: true });
    symlinkSync(host.clone, place.worktree);

    await repositories.ready(place, live);

    expect(lstatSync(place.worktree).isSymbolicLink()).toBe(false);
    expect(git(['-C', host.clone, 'rev-parse', '--abbrev-ref', 'HEAD']).trim()).toBe('develop');
    expect(git(['-C', host.clone, 'branch', '--list', 'fix/PAY-1']).trim()).toBe('');
    expect(existsSync(place.partial)).toBe(false);
  });

  test('Given a commit on its branch, when it is pushed, then the code host has it as that branch, and the clone no branch of it', async () => {
    const place = host.placeOf('PAY-1', 'fix/PAY-1');
    await repositories.ready(place, live);
    commitIn(place.worktree, 'two');
    const head = await repositories.reconfiguredHead(place, live);

    const pushed = await repositories.push(place, head ?? '', live);

    expect(pushed.code).toBe(0);
    expect(host.tipOf('fix/PAY-1')).toBe(head);
    expect(git(['-C', host.clone, 'branch', '--list']).trim()).toBe('* develop');
  });

  test("Given a project whose account names its SSH key, when the ticket is pushed, then git pushes with that key only, the ticket's objects borrowed beside it", async () => {
    const place = host.placeOf('PAY-1', 'fix/PAY-1', '~/.ssh/id_work');
    await repositories.ready(place, live);
    commitIn(place.worktree, 'two');
    const head = await repositories.reconfiguredHead(place, live);
    const processes = new PushesRecorded();

    const pushed = await new TicketRepositoriesOnDisk(processes).push(place, head ?? '', live);

    expect(pushed.code).toBe(0);
    expect(host.tipOf('fix/PAY-1')).toBe(head);
    expect(processes.pushes).toEqual([
      {
        GIT_SSH_COMMAND: `ssh -i '${homedir()}/.ssh/id_work' -o IdentitiesOnly=yes`,
        GIT_ALTERNATE_OBJECT_DIRECTORIES: join(place.gitData, 'objects'),
      },
    ]);
  });

  test('Given a branch the code host moved meanwhile, when the ticket is pushed, then it is refused, never forced', async () => {
    const place = host.placeOf('PAY-1', 'fix/PAY-1');
    await repositories.ready(place, live);
    commitIn(place.worktree, 'two');
    host.push('fix/PAY-1', 'a teammate');
    const theirs = host.tipOf('fix/PAY-1');

    const pushed = await repositories.push(
      place,
      (await repositories.reconfiguredHead(place, live)) ?? '',
      live,
    );

    expect(pushed.code).not.toBe(0);
    expect(host.tipOf('fix/PAY-1')).toBe(theirs);
  });

  test("Given a pre-push hook in the clone and one a session wrote in the ticket's repository, when the ticket is pushed, then neither runs", async () => {
    const place = host.placeOf('PAY-1', 'fix/PAY-1');
    await repositories.ready(place, live);
    commitIn(place.worktree, 'two');
    const ran = join(base, 'a hook ran');
    const hook = `#!/bin/sh\ntouch "${ran}"\nexit 1\n`;
    writeFileSync(join(host.clone, '.git', 'hooks', 'pre-push'), hook, { mode: 0o755 });
    writeFileSync(join(place.gitData, 'hooks', 'pre-push'), hook, { mode: 0o755 });

    const pushed = await repositories.push(
      place,
      (await repositories.reconfiguredHead(place, live)) ?? '',
      live,
    );

    expect(pushed.code).toBe(0);
    expect(existsSync(ran)).toBe(false);
  });

  test('Given a branch with no commit in its repository, or no repository, when its head is read, then there is none', async () => {
    const place = host.placeOf('PAY-1', 'fix/PAY-1');

    expect(await repositories.reconfiguredHead(place, live)).toBeNull();
  });

  test('Given its repository, when it is removed, then its worktree and its git data are gone', async () => {
    const place = host.placeOf('PAY-1', 'fix/PAY-1');
    await repositories.ready(place, live);

    await repositories.remove(place);

    expect([existsSync(place.worktree), existsSync(place.gitData)]).toEqual([false, false]);
  });
});

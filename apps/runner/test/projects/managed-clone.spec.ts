import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import type { ExecOptions, ExecResult } from '../../src/common/common.interface';
import { ProcessUtils } from '../../src/common/utils/process.utils';
import type { ClonePlace } from '../../src/projects/projects.interface';
import { ManagedCloneUtils } from '../../src/projects/utils/managed-clone.utils';
import { gitUtils } from '../common/runner-utils';
import { PauseUtils } from '../../src/common/utils/pause.utils';

// `ManagedCloneUtils`, the git of the Runner's own clones (D83): every command's settings and the
// clone's arguments (`--`); the clone made aside and moved in place, what a failed one left removed
// and a folder of the member's never removed; anything git cannot look into counted as a clone,
// never cloned over; the fetch and the default branch read again; the tree moved by the full ref;
// git's reason; each command with the SSH key of the project's account, or the machine's login.
let base: string;
let place: ClonePlace;
const live = new AbortController().signal;

// The settings every git command of the Runner's clones runs with (MANAGED_GIT_CONFIG).
const CONFIGURED = [
  '-c',
  'protocol.ext.allow=never',
  '-c',
  'protocol.file.allow=never',
  '-c',
  'core.hooksPath=/dev/null',
  '-c',
  'core.fsmonitor=false',
  '-c',
  'submodule.recurse=false',
  '-c',
  'gc.auto=0',
  '-c',
  'maintenance.auto=false',
];

beforeEach(async () => {
  base = await mkdtemp(join(tmpdir(), 'atw-managed-clone-'));
  place = {
    path: join(base, 'clones', 'bitbucket.org', 'acme', 'checkout'),
    partial: join(base, 'clones', '.partial', 'bitbucket.org', 'acme', 'checkout'),
  };
});

afterEach(() => rm(base, { recursive: true, force: true }));

// The machine's processes, recorded: what git was asked, with what SSH command, and what it does.
class RecordedProcesses extends ProcessUtils {
  readonly calls: string[][] = [];
  readonly sshCommands: (string | undefined)[] = [];

  constructor(private readonly answer: (options: ExecOptions) => Promise<ExecResult>) {
    super(new PauseUtils());
  }

  execFile(options: ExecOptions): Promise<ExecResult> {
    this.calls.push([options.file].concat(options.args));
    this.sshCommands.push(options.env?.GIT_SSH_COMMAND);
    return this.answer(options);
  }
}

const answering = (result: ExecResult) => new RecordedProcesses(() => Promise.resolve(result));

// A clone git makes: a folder with its .git, where it was told to clone.
const cloning = (code: number, stderr = '') =>
  new RecordedProcesses(async ({ args }) => {
    const into = args.at(-1) ?? '';
    await mkdir(join(into, '.git'), { recursive: true });
    await writeFile(join(into, '.git', 'HEAD'), 'ref: refs/heads/develop\n');
    return { code, stdout: '', stderr };
  });

describe('ManagedCloneUtils: the git of the Runner’s own clones (D83)', () => {
  test('Given a clone URL, when it is cloned, then git takes it after `--`, with none of what a repository could make it run, into a folder of its own, then moved in place', async () => {
    const processes = cloning(0);
    const utils = new ManagedCloneUtils(gitUtils(processes));

    const cloned = await utils.clone('git@bitbucket.org:acme/checkout.git', place, null, live);

    expect(cloned.code).toBe(0);
    expect(processes.calls).toEqual([
      ['git'].concat(CONFIGURED, [
        'clone',
        '--quiet',
        '--',
        'git@bitbucket.org:acme/checkout.git',
        place.partial,
      ]),
    ]);
    expect(await utils.exists(place.path)).toBe(true);
    expect(existsSync(place.partial)).toBe(false);
  });

  test('Given a clone that fails half-way, when it is cloned, then what it left is removed, and its place stays empty for the next session to clone again', async () => {
    const utils = new ManagedCloneUtils(gitUtils(cloning(128, 'fatal: early EOF\n')));

    const cloned = await utils.clone('git@bitbucket.org:acme/checkout.git', place, null, live);

    expect(cloned.code).toBe(128);
    expect(existsSync(place.partial)).toBe(false);
    expect(await utils.exists(place.path)).toBe(false);
  });

  test('Given a folder with files of its own where the clone goes, when it is cloned, then the clone is refused and nothing of the folder is removed', async () => {
    await mkdir(place.path, { recursive: true });
    await writeFile(join(place.path, 'notes.txt'), 'mine');
    const utils = new ManagedCloneUtils(gitUtils(cloning(0)));

    const cloned = await utils.clone('git@bitbucket.org:acme/checkout.git', place, null, live);

    expect(cloned.code).not.toBe(0);
    expect(existsSync(join(place.path, 'notes.txt'))).toBe(true);
    expect(existsSync(place.partial)).toBe(false);
  });

  test('Given something at the clone’s place that cannot be looked into, when the clone is looked for, then it counts as there: it is fetched and refused, never cloned over; only nothing at all is no clone', async () => {
    await mkdir(join(base, 'clones'), { recursive: true });
    await writeFile(join(base, 'clones', 'a-file'), 'mine');
    const utils = new ManagedCloneUtils(gitUtils());

    expect(await utils.exists(join(base, 'clones', 'a-file'))).toBe(true);
    expect(await utils.exists(join(base, 'nothing'))).toBe(false);
  });

  test('Given a clone, when it is fetched, then its remote is fetched and its default branch read again; a failed fetch reads nothing more', async () => {
    const fetching = answering({ code: 0, stdout: '', stderr: '' });
    await new ManagedCloneUtils(gitUtils(fetching)).fetch('/clones/checkout', null, live);
    const failing = answering({ code: 128, stdout: '', stderr: 'fatal: unreachable' });
    await new ManagedCloneUtils(gitUtils(failing)).fetch('/clones/checkout', null, live);

    expect(fetching.calls).toEqual([
      ['git'].concat(CONFIGURED, [
        '-C',
        '/clones/checkout',
        'fetch',
        '--quiet',
        '--prune',
        'origin',
      ]),
      ['git'].concat(CONFIGURED, [
        '-C',
        '/clones/checkout',
        'remote',
        'set-head',
        'origin',
        '--auto',
      ]),
    ]);
    expect(failing.calls).toHaveLength(1);
  });

  test.each([
    ['its base branch', 'develop', 'refs/remotes/origin/develop'],
    ['no base branch', null, 'refs/remotes/origin/HEAD'],
  ])(
    'Given %s, when the working tree follows it, then git checks out the full ref of the remote, detached',
    async (_, branch, ref) => {
      const processes = answering({ code: 0, stdout: '', stderr: '' });

      await new ManagedCloneUtils(gitUtils(processes)).follow(
        '/clones/checkout',
        branch,
        null,
        live,
      );

      expect(processes.calls).toEqual([
        ['git'].concat(CONFIGURED, [
          '-C',
          '/clones/checkout',
          'checkout',
          '--quiet',
          '--force',
          '--detach',
          ref,
        ]),
      ]);
    },
  );

  test('Given a project whose account names its SSH key, when it is cloned, fetched and followed, then every git runs ssh with that key only, its `~/` read from the home folder; with none, the Runner adds no SSH command', async () => {
    const cloned = cloning(0);
    await new ManagedCloneUtils(gitUtils(cloned)).clone(
      'git@github.com:acme/checkout.git',
      place,
      '~/.ssh/id_work',
      live,
    );
    const keyed = answering({ code: 0, stdout: '', stderr: '' });
    const utils = new ManagedCloneUtils(gitUtils(keyed));
    await utils.fetch(place.path, '~/.ssh/id_work', live);
    await utils.follow(place.path, 'develop', '~/.ssh/id_work', live);
    const unkeyed = answering({ code: 0, stdout: '', stderr: '' });
    await new ManagedCloneUtils(gitUtils(unkeyed)).fetch(place.path, null, live);

    const command = `ssh -i '${homedir()}/.ssh/id_work' -o IdentitiesOnly=yes`;
    expect(cloned.sshCommands).toEqual([command]);
    expect(keyed.sshCommands).toEqual([command, command, command]);
    // With none, the machine's own: whatever the Runner was started with, nothing added.
    const own = process.env.GIT_SSH_COMMAND;
    expect(unkeyed.sshCommands).toEqual([own, own]);
  });
});

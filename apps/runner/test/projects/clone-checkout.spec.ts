import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import type { ExecResult } from '../../src/common/common.interface';
import type { CheckoutProject } from '../../src/protocol/projects/projects.interface';
import type { ClonePlace } from '../../src/projects/projects.interface';
import type { CheckoutRequest } from '../../src/protocol/projects/projects.types';
import { MANAGED_GIT_CONFIG } from '../../src/projects/projects.constants';
import { LocalSecretsUtils } from '../../src/projects/utils/local-secrets.utils';
import { ManagedCloneUtils } from '../../src/projects/utils/managed-clone.utils';
import { cloneCheckoutOver } from '../sessions/local-runner-fixtures';
import { gitUtils } from '../common/runner-utils';

// `CloneCheckout` over bare repositories of a temporary code host, the Runner's git all through but
// for a local path allowed (D83): a first session clones the repository beside the data directory,
// on its base branch, and a later one fetches and moves to the new tip; a clone a triage reads
// keeps its working tree until no session reads it, a resolver never counting; an area released
// twice let go of once; two sessions at once clone once; a failed fetch said in the log; a project
// that cannot be cloned, or with no clone URL, refused `PROJECT_NOT_CLONED`, and what such a
// session had counted counted no more.
let base: string;
let clonesDir: string;
let plansDir: string;
// The code host: a bare repository per project, each with a working copy that pushes to it.
let remotes: Map<string, string>;

const git = (args: string[], cwd?: string): string =>
  execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com'].concat(args), {
    cwd,
    stdio: 'pipe',
  }).toString();

// A repository of the code host, its base branch `develop` holding one commit of `name.txt`.
const hostRepository = async (name: string): Promise<void> => {
  const bare = join(base, 'host', `${name}.git`);
  const work = join(base, 'host', `${name}-work`);
  git(['init', '-q', '--bare', '--initial-branch=develop', bare]);
  git(['clone', '-q', bare, work]);
  await commit(name, 'one');
  remotes.set(cloneUrlOf(name), bare);
};

// A commit pushed to the base branch of the code host's repository.
const commit = async (name: string, text: string): Promise<void> => {
  const work = join(base, 'host', `${name}-work`);
  await writeFile(join(work, `${name}.txt`), text);
  git(['add', '.'], work);
  git(['commit', '-q', '-m', text], work);
  git(['push', '-q', 'origin', 'HEAD:develop'], work);
};

const cloneUrlOf = (name: string) => `git@bitbucket.org:acme/${name}.git`;
const clonePathOf = (name: string) => join(clonesDir, 'bitbucket.org', 'acme', name);

const projectOf = (
  name: string,
  cloneUrl: string | null = cloneUrlOf(name),
  sshKeyPath: string | null = null,
): CheckoutProject => ({
  id: `project-${name}`,
  name,
  remoteUrl: `https://bitbucket.org/acme/${name}.git`,
  cloneUrl,
  baseBranch: 'develop',
  sshKeyPath,
});

// The SSH key of a project's code host account, as its job names it.
const ACCOUNT_KEY = '~/.ssh/id_work';

const live = new AbortController().signal;

const triageOf = (name: string): CheckoutRequest => ({
  source: 'code_host',
  kind: 'repository',
  project: projectOf(name),
});

// The machine's git, but the code host is on this disk: a clone URL is cloned from its bare folder,
// which git may read as a local path here only. Everything else is the Runner's own git.
// It records the SSH key each command was given, in order.
class LocalCodeHost extends ManagedCloneUtils {
  readonly cloned: string[] = [];
  readonly logins: [string, string | null][] = [];
  protected readonly settings = MANAGED_GIT_CONFIG.filter(
    (setting) => setting !== 'protocol.file.allow=never',
  );

  constructor() {
    super(gitUtils());
  }

  clone(
    cloneUrl: string,
    place: ClonePlace,
    sshKeyPath: string | null,
    signal: AbortSignal,
  ): Promise<ExecResult> {
    this.cloned.push(cloneUrl);
    this.logins.push(['clone', sshKeyPath]);
    return super.clone(
      remotes.get(cloneUrl) ?? join(base, 'nowhere.git'),
      place,
      sshKeyPath,
      signal,
    );
  }

  fetch(path: string, sshKeyPath: string | null, signal: AbortSignal): Promise<ExecResult> {
    this.logins.push(['fetch', sshKeyPath]);
    return super.fetch(path, sshKeyPath, signal);
  }

  follow(
    path: string,
    branch: string | null,
    sshKeyPath: string | null,
    signal: AbortSignal,
  ): Promise<ExecResult> {
    this.logins.push(['follow', sshKeyPath]);
    return super.follow(path, branch, sshKeyPath, signal);
  }
}

// A code host whose SSH refuses the account's key: git fails with ssh's own words.
class RefusingCodeHost extends ManagedCloneUtils {
  constructor() {
    super(gitUtils());
  }

  clone(): Promise<ExecResult> {
    return Promise.resolve({
      code: 128,
      stdout: '',
      stderr:
        'git@bitbucket.org: Permission denied (publickey).\nfatal: Could not read from remote repository.\n',
    });
  }
}

// Local secrets git cannot list: the checkout fails after its clones were made ready.
class UnlistedSecrets extends LocalSecretsUtils {
  constructor() {
    super(gitUtils());
  }

  of(): Promise<string[]> {
    return Promise.reject(new Error('git cannot list the ignored files'));
  }
}

// What the clone's working tree holds of the project's file.
const contentOf = (name: string) => readFileSync(join(clonePathOf(name), `${name}.txt`), 'utf8');
const remoteTipOf = (name: string) =>
  git(['-C', clonePathOf(name), 'rev-parse', 'refs/remotes/origin/develop']).trim();
const headOf = (name: string) => git(['-C', clonePathOf(name), 'rev-parse', 'HEAD']).trim();

beforeEach(async () => {
  base = await mkdtemp(join(tmpdir(), 'atw-clone-checkout-'));
  clonesDir = join(base, 'data-clones');
  plansDir = join(base, 'data', 'plans');
  remotes = new Map();
  await hostRepository('checkout');
  await hostRepository('payments');
});

afterEach(() => rm(base, { recursive: true, force: true }));

describe('CloneCheckout: the Runner clones a project of the code host itself (D83)', () => {
  test('Given no clone yet, when a resolver is checked out, then the Runner clones it beside its data directory, on its base branch, the folder of its tickets’ repositories beside it', async () => {
    const host = new LocalCodeHost();
    const checkout = cloneCheckoutOver({ clonesDir, plansDir, git: host });

    const area = await checkout.resolve(
      {
        source: 'code_host',
        kind: 'worktrees',
        project: projectOf('checkout'),
        slot: 1,
        tickets: [],
      },
      live,
    );

    const clone = clonePathOf('checkout');
    const ticketsDir = join(clonesDir, 'bitbucket.org', 'acme', 'checkout.tickets');
    const slots = [1, 2, 3, 4, 5].map((slot) => join(ticketsDir, `slot-${slot}`));
    const slotDir = join(ticketsDir, 'slot-1');
    expect(area).toStrictEqual({
      cwd: clone,
      addDirs: [slotDir, clone],
      ensureDirs: slots.concat(join(slotDir, '.git-data'), join(slotDir, '.partial')),
      writable: [slotDir],
      repoPath: clone,
      paths: { repoPath: clone, worktreesDir: slotDir },
      clones: [clone],
      localSecrets: [],
      notices: [],
      tickets: [],
      otherSlotsTickets: slots.slice(1),
    });
    expect(host.cloned).toEqual([cloneUrlOf('checkout')]);
    expect(contentOf('checkout')).toBe('one');
    expect(headOf('checkout')).toBe(remoteTipOf('checkout'));
  });

  test('Given its clone, when a later session is checked out, then it is fetched, not cloned again, and its working tree is at the tip of its base branch', async () => {
    const host = new LocalCodeHost();
    const checkout = cloneCheckoutOver({ clonesDir, plansDir, git: host });
    checkout.release(await checkout.resolve(triageOf('checkout'), live));
    await commit('checkout', 'two');

    const area = await checkout.resolve(triageOf('checkout'), live);

    expect(host.cloned).toHaveLength(1);
    expect(area.notices).toEqual([]);
    expect(contentOf('checkout')).toBe('two');
  });

  test('Given a session reading the clone, when another one is checked out, then the clone is fetched but its working tree stays; once neither reads it, the next one moves it', async () => {
    const checkout = cloneCheckoutOver({ clonesDir, plansDir, git: new LocalCodeHost() });
    const reading = await checkout.resolve(triageOf('checkout'), live);
    await commit('checkout', 'two');

    const second = await checkout.resolve(triageOf('checkout'), live);

    expect(contentOf('checkout')).toBe('one');
    expect(headOf('checkout')).not.toBe(remoteTipOf('checkout'));
    checkout.release(reading);
    checkout.release(second);
    await checkout.resolve(triageOf('checkout'), live);
    expect(contentOf('checkout')).toBe('two');
  });

  test('Given two sessions of a project not cloned yet starting at once, when both are checked out, then it is cloned once and both work in it', async () => {
    const host = new LocalCodeHost();
    const checkout = cloneCheckoutOver({ clonesDir, plansDir, git: host });

    const [first, second] = await Promise.all([
      checkout.resolve(triageOf('checkout'), live),
      checkout.resolve(triageOf('checkout'), live),
    ]);

    expect(host.cloned).toHaveLength(1);
    expect(first.cwd).toBe(clonePathOf('checkout'));
    expect(second.cwd).toBe(clonePathOf('checkout'));
  });

  test('Given a clone whose fetch fails, when a session is checked out, then it works on what was fetched before, and its log is told why', async () => {
    const checkout = cloneCheckoutOver({ clonesDir, plansDir, git: new LocalCodeHost() });
    checkout.release(await checkout.resolve(triageOf('checkout'), live));
    await rm(join(base, 'host', 'checkout.git'), { recursive: true, force: true });

    const area = await checkout.resolve(triageOf('checkout'), live);

    expect(area.cwd).toBe(clonePathOf('checkout'));
    expect(contentOf('checkout')).toBe('one');
    expect(area.notices).toHaveLength(1);
    expect(area.notices[0]).toMatch(
      /^The fetch of checkout failed \(.+\): this session works on what was fetched before$/,
    );
  });

  test("Given a project the Runner cannot clone, when a session is checked out, then it is refused PROJECT_NOT_CLONED with git's reason", async () => {
    const checkout = cloneCheckoutOver({ clonesDir, plansDir, git: new LocalCodeHost() });

    await expect(checkout.resolve(triageOf('missing'), live)).rejects.toMatchObject({
      code: 'PROJECT_NOT_CLONED',
      message: expect.stringMatching(/^missing could not be cloned: .+/),
    });
  });

  test('Given a project whose code host account names its SSH key, when it is cloned, then fetched by a later session, then its clone, its fetch and each move of its tree run with that key', async () => {
    const host = new LocalCodeHost();
    const checkout = cloneCheckoutOver({ clonesDir, plansDir, git: host });
    const keyed: CheckoutRequest = {
      source: 'code_host',
      kind: 'repository',
      project: projectOf('checkout', cloneUrlOf('checkout'), ACCOUNT_KEY),
    };

    checkout.release(await checkout.resolve(keyed, live));
    await checkout.resolve(keyed, live);

    expect(host.logins).toEqual([
      ['clone', ACCOUNT_KEY],
      ['follow', ACCOUNT_KEY],
      ['fetch', ACCOUNT_KEY],
      ['follow', ACCOUNT_KEY],
    ]);
  });

  test("Given a project whose account's key its code host refuses, when a session is checked out, then it is refused PROJECT_NOT_CLONED with ssh's reason", async () => {
    const checkout = cloneCheckoutOver({ clonesDir, plansDir, git: new RefusingCodeHost() });

    await expect(
      checkout.resolve(
        {
          source: 'code_host',
          kind: 'repository',
          project: projectOf('checkout', cloneUrlOf('checkout'), ACCOUNT_KEY),
        },
        live,
      ),
    ).rejects.toMatchObject({
      code: 'PROJECT_NOT_CLONED',
      message: 'checkout could not be cloned: git@bitbucket.org: Permission denied (publickey).',
    });
  });

  test('Given a project its code host gives no clone URL for, when a session is checked out, then it is refused PROJECT_NOT_CLONED, saying so', async () => {
    const checkout = cloneCheckoutOver({ clonesDir, plansDir, git: new LocalCodeHost() });

    await expect(
      checkout.resolve(
        { source: 'code_host', kind: 'repository', project: projectOf('checkout', null) },
        live,
      ),
    ).rejects.toMatchObject({
      code: 'PROJECT_NOT_CLONED',
      message:
        'checkout could not be cloned: its code host gives no URL this machine may clone it from',
    });
  });

  test('Given a plan whose second repository cannot be cloned, when it is checked out, then it is refused, and the first is no longer read by it: the next session moves its working tree', async () => {
    const checkout = cloneCheckoutOver({ clonesDir, plansDir, git: new LocalCodeHost() });

    await expect(
      checkout.resolve(
        {
          source: 'code_host',
          kind: 'plan',
          planId: 'plan-1',
          repositories: [projectOf('checkout'), projectOf('missing')],
        },
        live,
      ),
    ).rejects.toMatchObject({ code: 'PROJECT_NOT_CLONED' });
    await commit('checkout', 'two');
    await checkout.resolve(triageOf('checkout'), live);

    expect(contentOf('checkout')).toBe('two');
  });

  test("Given a planner turn, when its plan is checked out, then it works in the plan's folder and reads the Runner's clones of its repositories, in their order", async () => {
    const checkout = cloneCheckoutOver({ clonesDir, plansDir, git: new LocalCodeHost() });

    const area = await checkout.resolve(
      {
        source: 'code_host',
        kind: 'plan',
        planId: 'plan-1',
        repositories: [projectOf('payments'), projectOf('checkout')],
      },
      live,
    );

    expect(area.cwd).toBe(join(plansDir, 'plan-1'));
    expect(area.paths).toEqual({
      repositoryPath1: clonePathOf('payments'),
      repositoryPath2: clonePathOf('checkout'),
    });
    expect(area.clones).toEqual([clonePathOf('payments'), clonePathOf('checkout')]);
    expect(existsSync(join(clonePathOf('payments'), 'payments.txt'))).toBe(true);
  });

  test('Given a resolver working in its worktrees, when a triage is checked out, then the clone’s working tree moves all the same: a resolver never reads it', async () => {
    const checkout = cloneCheckoutOver({ clonesDir, plansDir, git: new LocalCodeHost() });
    await checkout.resolve(
      {
        source: 'code_host',
        kind: 'worktrees',
        project: projectOf('checkout'),
        slot: 1,
        tickets: [],
      },
      live,
    );
    await commit('checkout', 'two');

    await checkout.resolve(triageOf('checkout'), live);

    expect(contentOf('checkout')).toBe('two');
  });

  test('Given an area released twice, when the next session is checked out, then it is counted once: a session still reading keeps the tree where it is', async () => {
    const checkout = cloneCheckoutOver({ clonesDir, plansDir, git: new LocalCodeHost() });
    const reading = await checkout.resolve(triageOf('checkout'), live);
    const done = await checkout.resolve(triageOf('checkout'), live);
    checkout.release(done);
    checkout.release(done);
    await commit('checkout', 'two');

    await checkout.resolve(triageOf('checkout'), live);

    expect(contentOf('checkout')).toBe('one');
    checkout.release(reading);
  });

  test.each([
    ['an SSH host of two dots', 'git@..:acme/outside.git'],
    ['an ssh:// host of two dots', 'ssh://git@..:22/acme/outside.git'],
  ])(
    'Given a clone URL with %s, which the job’s schema refuses, when a checkout is asked for it all the same, then it is refused and nothing is written outside the clones folder',
    async (_, cloneUrl) => {
      const host = new LocalCodeHost();
      const checkout = cloneCheckoutOver({ clonesDir, plansDir, git: host });

      await expect(
        checkout.resolve(
          { source: 'code_host', kind: 'repository', project: projectOf('outside', cloneUrl) },
          live,
        ),
      ).rejects.toMatchObject({ code: 'PROJECT_NOT_CLONED' });
      expect(host.cloned).toEqual([]);
      expect(existsSync(join(base, 'acme'))).toBe(false);
    },
  );

  test('Given the local secrets of a clone that cannot be listed, when a triage is checked out, then it is refused and counts as no reader: the next session moves the tree', async () => {
    const failing = cloneCheckoutOver({
      clonesDir,
      plansDir,
      git: new LocalCodeHost(),
      secrets: new UnlistedSecrets(),
    });
    await expect(failing.resolve(triageOf('checkout'), live)).rejects.toThrow('cannot list');
    await commit('checkout', 'two');

    await failing.resolve(triageOf('checkout'), live).catch(() => undefined);

    expect(contentOf('checkout')).toBe('two');
  });
});

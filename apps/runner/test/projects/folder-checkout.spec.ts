import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { CheckoutProject } from '../../src/protocol/projects/projects.interface';
import type { CheckoutRequest } from '../../src/protocol/projects/projects.types';
import { CheckoutPlaceholdersUtils } from '../../src/projects/utils/checkout-placeholders.utils';
import { cloneAt, folderCheckoutOver } from '../sessions/local-runner-fixtures';

// `FolderCheckout.resolve` over git clones in a temporary repositories folder, with no database:
// the working area of a triage, a resolver (its slot's tickets' repositories beside the clone, the
// other slots' folders made and named), a planner and a publisher; the local secrets of every
// repository of a plan; the paths each kind answers, the placeholders the run planner leaves; a
// clone found by its remote — the one it configures, whatever the person's `insteadOf` rules —, the
// folder of the project's name first, a project with no remote the clone of its name; and the
// refusals, by name, when no clone can be found.
let base: string;
let reposRoot: string;
let plansDir: string;

beforeEach(async () => {
  base = await mkdtemp(join(tmpdir(), 'atw-folder-checkout-'));
  reposRoot = join(base, 'repos');
  plansDir = join(base, 'data', 'plans');
  await mkdir(reposRoot, { recursive: true });
  cloneAt(join(reposRoot, 'checkout'), 'git@bitbucket.org:acme/checkout.git');
  cloneAt(join(reposRoot, 'payments'), 'git@bitbucket.org:acme/payments.git');
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await rm(base, { recursive: true, force: true });
});

// A project as a job names it: an id, a name and a git remote, never a folder.
const projectOf = (name: string, remoteUrl: string | null = `git@bitbucket.org:acme/${name}.git`) =>
  ({
    id: `project-${name}`,
    name,
    remoteUrl,
    cloneUrl: null,
    baseBranch: null,
    sshKeyPath: null,
  }) satisfies CheckoutProject;

// The checkout of the Runner over the repositories folder: no database, the disk only.
const checkout = (root: string | null = reposRoot) =>
  folderCheckoutOver({ reposRoot: root, plansDir });

describe('FolderCheckout.resolve: the working area of each kind of session, as before the port', () => {
  test('Given a triage session, when its repository is checked out, then it works in the repository and reads nothing else', async () => {
    const area = await checkout().resolve({
      source: 'folder',
      kind: 'repository',
      project: projectOf('checkout'),
    });

    expect(area).toStrictEqual({
      cwd: join(reposRoot, 'checkout'),
      addDirs: [join(reposRoot, 'checkout')],
      ensureDirs: [],
      writable: [],
      repoPath: join(reposRoot, 'checkout'),
      paths: { repoPath: join(reposRoot, 'checkout') },
      clones: [join(reposRoot, 'checkout')],
      localSecrets: [],
      notices: [],
      tickets: [],
      otherSlotsTickets: [],
    });
  });

  test("Given a resolver session, new or a follow-up, when its repository is checked out, then the folder of its slot's tickets' repositories is beside it, created and added, each ticket's worktree and git data in it, its key made one word, and the folders of the other slots made and named, for its sandbox to deny (D86)", async () => {
    const area = await checkout().resolve({
      source: 'folder',
      kind: 'worktrees',
      project: projectOf('checkout'),
      slot: 2,
      tickets: [
        { key: 'PAY-1', branch: 'fix/PAY-1' },
        { key: 'acme/pay#2', branch: 'feat/acme-pay-2' },
      ],
    });

    const clone = join(reposRoot, 'checkout');
    const ticketsDir = join(reposRoot, 'checkout.tickets');
    const slots = [1, 2, 3, 4, 5].map((slot) => join(ticketsDir, `slot-${slot}`));
    const slotDir = join(ticketsDir, 'slot-2');
    const ticket = { clone, baseBranch: null, sshKeyPath: null };
    expect(area).toStrictEqual({
      cwd: clone,
      addDirs: [slotDir, join(reposRoot, 'checkout')],
      ensureDirs: slots.concat(join(slotDir, '.git-data'), join(slotDir, '.partial')),
      writable: [slotDir],
      repoPath: clone,
      paths: { repoPath: clone, worktreesDir: slotDir },
      clones: [clone],
      localSecrets: [],
      notices: [],
      tickets: [
        {
          ...ticket,
          key: 'PAY-1',
          branch: 'fix/PAY-1',
          worktree: join(slotDir, 'PAY-1'),
          gitData: join(slotDir, '.git-data', 'PAY-1'),
          partial: join(slotDir, '.partial', 'PAY-1'),
        },
        {
          ...ticket,
          key: 'acme/pay#2',
          branch: 'feat/acme-pay-2',
          worktree: join(slotDir, 'acme_pay_2'),
          gitData: join(slotDir, '.git-data', 'acme_pay_2'),
          partial: join(slotDir, '.partial', 'acme_pay_2'),
        },
      ],
      otherSlotsTickets: slots.filter((dir) => dir !== slotDir),
    });
  });

  test("Given a planner session, when its plan is checked out, then it works in the plan's folder and reads the plan's repositories", async () => {
    const area = await checkout().resolve({
      source: 'folder',
      kind: 'plan',
      planId: 'plan-1',
      repositories: [projectOf('checkout'), projectOf('payments')],
    });

    expect(area).toStrictEqual({
      cwd: join(plansDir, 'plan-1'),
      addDirs: [join(reposRoot, 'checkout'), join(reposRoot, 'payments')],
      ensureDirs: [join(plansDir, 'plan-1')],
      writable: [join(plansDir, 'plan-1')],
      repoPath: null,
      paths: {
        repositoryPath1: join(reposRoot, 'checkout'),
        repositoryPath2: join(reposRoot, 'payments'),
      },
      clones: [join(reposRoot, 'checkout'), join(reposRoot, 'payments')],
      localSecrets: [],
      notices: [],
      tickets: [],
      otherSlotsTickets: [],
    });
  });

  test("Given a publisher session, when its plan is checked out, then it works in the plan's folder only, with or without a repositories folder", async () => {
    const publisher: CheckoutRequest = {
      source: 'folder',
      kind: 'plan',
      planId: 'plan-1',
      repositories: [],
    };
    const expected = {
      cwd: join(plansDir, 'plan-1'),
      addDirs: [],
      ensureDirs: [join(plansDir, 'plan-1')],
      writable: [join(plansDir, 'plan-1')],
      repoPath: null,
      paths: {},
      clones: [],
      localSecrets: [],
      notices: [],
      tickets: [],
      otherSlotsTickets: [],
    };

    expect(await checkout().resolve(publisher)).toStrictEqual(expected);
    expect(await checkout(null).resolve(publisher)).toStrictEqual(expected);
  });

  test('Given a plan whose repositories have local secrets, when it is checked out, then those of every repository it reads are hidden', async () => {
    await writeFile(join(reposRoot, 'checkout', '.gitignore'), '.env\n');
    await writeFile(join(reposRoot, 'checkout', '.env'), 'TOKEN=1');
    await writeFile(join(reposRoot, 'payments', '.gitignore'), 'local.yml\n');
    await writeFile(join(reposRoot, 'payments', 'local.yml'), 'password: x');

    const area = await checkout().resolve({
      source: 'folder',
      kind: 'plan',
      planId: 'plan-1',
      repositories: [projectOf('checkout'), projectOf('payments')],
    });

    expect(area.localSecrets).toStrictEqual([
      join(reposRoot, 'checkout', '.env'),
      join(reposRoot, 'payments', 'local.yml'),
    ]);
  });

  test('Given every kind of request, when it is checked out, then the paths it answers are the placeholders the run planner leaves for it', async () => {
    const placeholders = new CheckoutPlaceholdersUtils();
    const requests: CheckoutRequest[] = [
      { source: 'folder', kind: 'repository', project: projectOf('checkout') },
      {
        source: 'folder',
        kind: 'worktrees',
        project: projectOf('checkout'),
        slot: 1,
        tickets: [],
      },
      {
        source: 'folder',
        kind: 'plan',
        planId: 'plan-1',
        repositories: [projectOf('checkout'), projectOf('payments')],
      },
    ];

    const answered = await Promise.all(
      requests.map(async (request) => Object.keys((await checkout().resolve(request)).paths)),
    );

    expect(answered).toStrictEqual(requests.map((request) => placeholders.namesOf(request)));
  });
});

describe('FolderCheckout.resolve: the clone found by its git remote, with no database', () => {
  test("Given a clone in a folder of another name whose remote is the HTTPS form of the project's, when it is checked out, then that clone is the repository", async () => {
    cloneAt(join(reposRoot, 'my-ledger'), 'https://someone@bitbucket.org/acme/Ledger');

    const area = await checkout().resolve({
      source: 'folder',
      kind: 'repository',
      project: projectOf('ledger'),
    });

    expect(area.cwd).toBe(join(reposRoot, 'my-ledger'));
  });

  test("Given two clones of one remote, when it is checked out, then the folder of the project's name wins", async () => {
    cloneAt(join(reposRoot, 'checkout-old'), 'ssh://git@bitbucket.org/acme/checkout.git');

    const area = await checkout().resolve({
      source: 'folder',
      kind: 'repository',
      project: projectOf('checkout'),
    });

    expect(area.cwd).toBe(join(reposRoot, 'checkout'));
  });

  test("Given the person's git configuration rewriting the project's host (insteadOf), when it is checked out, then the clone is found by the remote it configures", async () => {
    const home = join(base, 'home');
    await mkdir(home);
    await writeFile(
      join(home, '.gitconfig'),
      '[url "git@ssh.bitbucket.org:"]\n\tinsteadOf = git@bitbucket.org:\n',
    );
    vi.stubEnv('HOME', home);

    const area = await checkout().resolve({
      source: 'folder',
      kind: 'repository',
      project: projectOf('checkout'),
    });

    expect(area.cwd).toBe(join(reposRoot, 'checkout'));
  });

  test('Given a project with no remote, when it is checked out, then it is the clone of its name', async () => {
    cloneAt(join(reposRoot, 'scratch'), null);

    const area = await checkout().resolve({
      source: 'folder',
      kind: 'repository',
      project: projectOf('scratch', null),
    });

    expect(area.cwd).toBe(join(reposRoot, 'scratch'));
  });
});

describe('FolderCheckout.resolve: a project that cannot be checked out here', () => {
  test.each([
    ['no clone has its remote', () => projectOf('checkout', 'git@bitbucket.org:acme/other.git')],
    ['its clone is gone from the disk', () => projectOf('gone')],
    ['its folder is no git repository', () => projectOf('plain')],
  ])(
    'Given a project when %s, when it is checked out, then it is refused by its name',
    async (_, project) => {
      await mkdir(join(reposRoot, 'plain'));
      const { name } = project();

      await expect(
        checkout().resolve({
          source: 'folder',
          kind: 'worktrees',
          project: project(),
          slot: 1,
          tickets: [],
        }),
      ).rejects.toThrow(
        `${name} cannot be checked out on this machine: it is not in the repositories folder`,
      );
    },
  );

  test.each([
    ['no repositories folder is set', null],
    ['the repositories folder is gone', '/nowhere/repos'],
  ])('Given %s, when a project is checked out, then it is refused', async (_, root) => {
    await expect(
      checkout(root).resolve({
        source: 'folder',
        kind: 'repository',
        project: projectOf('checkout'),
      }),
    ).rejects.toMatchObject({ code: 'PROJECT_NOT_CHECKED_OUT' });
  });

  test('Given a plan with a repository the folder does not hold, when it is checked out, then it is refused', async () => {
    await expect(
      checkout().resolve({
        source: 'folder',
        kind: 'plan',
        planId: 'plan-1',
        repositories: [projectOf('checkout'), projectOf('billing')],
      }),
    ).rejects.toMatchObject({ code: 'PROJECT_NOT_CHECKED_OUT' });
  });
});

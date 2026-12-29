import { CaselessGlobUtils } from '../../src/sessions/utils/caseless-glob.utils';
import { matchesGlob } from 'node:path';
import { describe, expect, test } from 'vitest';
import { PathContainmentUtils } from '../../src/common/utils/path-containment.utils';
import type { FileDenial } from '../../src/harnesses/harnesses.interface';
import type { FileDenialAccess, FileDenialScope } from '../../src/harnesses/harnesses.types';
import type { AgentPolicy } from '../../src/protocol/harnesses/harnesses.types';
import { ProtectedFolderAdded } from '../../src/sessions/sessions.errors';
import { HOME_NO_READ, NO_READ_NAMES, SESSION_CACHES } from '../../src/sessions/sessions.constants';
import type { SandboxPlace } from '../../src/sessions/sessions.interface';
import { RunSandboxUtils } from '../../src/sessions/utils/run-sandbox.utils';

// `RunSandboxUtils` (D86–D88, D113, D133, D176): none for a session that runs no command; a
// confined session writes its worktrees, its run's `TMPDIR` and the tools' caches, never the rest
// of the home, and reaches every host but the code host's; the planner's writes nothing and reaches
// no host; `denialsOf`, one table of rules, never the data directory, the SSH keys, git's
// configuration, the clones nor any `.git`, and nothing reads what no session reads; which folders
// beside its working folder a session may be given; the mode of each actor; and the `.env` names
// denied in any case, `.env.example` not.

const sandboxes = new RunSandboxUtils(new PathContainmentUtils(), new CaselessGlobUtils());

// The policies of the actors (ACTOR_PROFILES, apps/api): what of them the sandbox reads.
type Policy = Pick<AgentPolicy, 'shell' | 'git' | 'files'>;
const TRIAGE: Policy = { files: 'read', shell: 'none', git: { access: 'none' } };
const RESOLVER: Policy = {
  files: 'edit_worktrees',
  shell: 'confined',
  git: { access: 'own_branches' },
};
const PLANNER: Policy = {
  files: 'read',
  shell: 'none',
  git: { access: 'history', commands: ['log'] },
};
const place: SandboxPlace = {
  home: '/home/dev',
  dataDir: '/home/dev/.tillerly',
  writable: ['/repos/checkout.tickets/slot-1'],
  tmpDir: '/tmp/tillerly-run-1',
  machineCaches: ['/home/dev/.sbt'],
  machineNoRead: ['/home/dev/.vault-token'],
  sessionBus: ['/run/user/1000/bus', '/run/user/1000/keyring'],
  harnessNoRead: ['.claude/.credentials.json'],
  clones: ['/repos/checkout'],
  localSecrets: ['/repos/checkout/.env', '/repos/checkout/.mcp.json'],
  applicationPaths: ['/Applications/Tillerly.app'],
  tickets: [
    {
      key: 'PAY-1',
      branch: 'fix/PAY-1',
      clone: '/repos/checkout',
      baseBranch: 'develop',
      sshKeyPath: null,
      worktree: '/repos/checkout.tickets/slot-1/PAY-1',
      gitData: '/repos/checkout.tickets/slot-1/.git-data/PAY-1',
      partial: '/repos/checkout.tickets/slot-1/.partial/PAY-1',
    },
  ],
  otherSlotsTickets: ['/repos/checkout.tickets/slot-2', '/repos/checkout.tickets/slot-3'],
  otherWorktrees: [
    '/repos/cart.tickets',
    '/repos/cart.auto-resolver',
    '/repos/checkout.tickets/PAY-0',
  ],
  unreachableHosts: ['bitbucket.org', '*.bitbucket.org'],
  // The Runner's proxy of the session (D133).
  proxyPort: 51_234,
  outsideCommands: [],
  // As NamedFilesUtils finds them on a platform whose sandbox does not read the names (D113).
  namedFiles: {
    noRead: ['/home/dev/projects/tillerly/apps/api/.env', '/home/dev/shop/.env.local'],
    noWrite: ['/home/dev/projects/tillerly/.git', '/home/dev/shop/.git'],
  },
};

const rows = (
  access: FileDenialAccess,
  scope: FileDenialScope,
  targets: readonly string[],
): FileDenial[] => targets.map((target) => ({ access, scope, target }));

// What no session reads: the data directory, the SSH keys, the files a git login keeps its
// credentials in (D87), the folders of credentials and the machine's, the user's session bus and
// keychain's folder (Linux), the clones' local secrets, and the `.env` files named by their paths
// (D113); every `.env` by its name.
const NO_READ: FileDenial[] = rows('read', 'path', [
  '/home/dev/.tillerly',
  '/home/dev/.ssh',
  '/home/dev/.git-credentials',
  '/home/dev/.config/git/credentials',
  '/home/dev/.netrc',
  '/home/dev/.config/gh',
  '/home/dev/.config/glab-cli',
  '/home/dev/.config/hub',
])
  .concat(
    rows(
      'read',
      'path',
      HOME_NO_READ.map((path) => `/home/dev/${path}`),
    ),
  )
  .concat(rows('read', 'path', ['/home/dev/.claude/.credentials.json']))
  .concat(
    rows('read', 'path', [
      '/home/dev/.vault-token',
      '/run/user/1000/bus',
      '/run/user/1000/keyring',
      '/repos/checkout/.env',
      '/repos/checkout/.mcp.json',
      // The application the Runner runs within (D203): its binary, run as Node, is the keychain's.
      '/Applications/Tillerly.app',
      '/home/dev/projects/tillerly/apps/api/.env',
      '/home/dev/shop/.env.local',
    ]),
  )
  .concat(
    rows(
      'read',
      'name',
      NO_READ_NAMES.map((name) => new CaselessGlobUtils().of(name)),
    ),
  );

describe('RunSandboxUtils.of: the confinement of a session on the Runner (D86–D88, D176)', () => {
  test('Given a policy that runs no command, when its sandbox is built, then there is none', () => {
    expect(sandboxes.of(TRIAGE, place)).toBeNull();
  });

  test("Given a confined shell, when its sandbox is built, then its commands write its worktrees, its run's TMPDIR, the tools' caches and the machine's — never the rest of the home —, are approved inside it and reach the network through the Runner's proxy of the session (D133), which refuses the code host's hosts (D87)", () => {
    expect(sandboxes.of(RESOLVER, place)).toStrictEqual({
      writable: ['/repos/checkout.tickets/slot-1', '/tmp/tillerly-run-1']
        .concat(SESSION_CACHES.map((path) => `/home/dev/${path}`))
        .concat('/home/dev/.sbt'),
      unreachable: ['bitbucket.org', '*.bitbucket.org'],
      proxyPort: 51_234,
      outsideCommands: [],
      approvesCommands: true,
    });
  });

  test("Given a session whose only commands read git's history (the planner), when its sandbox is built, then they write nothing, reach no host through Claude Code's own proxy, and run only when its rules allow them (D88)", () => {
    expect(sandboxes.of(PLANNER, place)).toStrictEqual({
      writable: [],
      unreachable: ['*'],
      proxyPort: null,
      outsideCommands: [],
      approvesCommands: false,
    });
  });
});

describe("SESSION_CACHES: the true cache folders, never a tool's home", () => {
  // What a tool runs later outside any sandbox, which no session writes unless its machine adds it:
  // npx's and pnpm dlx's packages, the global programs, the sources cargo and go build from, Maven's
  // plugins, Gradle's wrappers, JDKs, init scripts and properties.
  const CODE: readonly string[] = [
    '.npm/_npx',
    'Library/Caches/pnpm/dlx',
    'Library/pnpm',
    '.bun/bin',
    '.yarn/bin',
    '.cargo/registry/src',
    '.cargo/git',
    '.cargo/bin',
    'go/pkg/mod/github.com',
    'go/bin',
    '.m2/repository',
    '.m2/wrapper',
    '.gradle/wrapper',
    '.gradle/jdks',
    '.gradle/init.d',
    '.gradle/gradle.properties',
  ];
  const paths = new PathContainmentUtils();

  test.each(CODE)('Given %s, then no cache folder holds it', (code) => {
    expect(
      SESSION_CACHES.filter((cache) => paths.isWithin(`/home/dev/${cache}`, `/home/dev/${code}`)),
    ).toStrictEqual([]);
  });
});

describe("RunSandboxUtils.denialsOf: one table of rules, the sandbox's and the permissions' (D176)", () => {
  test("Given a confined shell, then it never writes the data directory, the SSH keys, git's configuration, the clones, any .git — by its name, and by its path where the sandbox does not read the name —, its tickets' configuration, hooks and commondir by their literal paths, the folder their repositories are made in, the other slots' tickets (D86) nor the Runner's other worktrees (D90); and reads no secret, no folder of credentials, nor any .env (D113)", () => {
    expect(sandboxes.denialsOf(RESOLVER, place)).toStrictEqual(
      rows(
        'write',
        'path',
        [
          '/home/dev/.tillerly',
          '/home/dev/.ssh',
          '/home/dev/.gitconfig',
          '/home/dev/.config/git',
        ].concat([
          '/repos/checkout',
          '/repos/checkout.tickets/slot-1/.git-data/PAY-1/config',
          '/repos/checkout.tickets/slot-1/.git-data/PAY-1/hooks',
          '/repos/checkout.tickets/slot-1/.git-data/PAY-1/commondir',
          '/repos/checkout.tickets/slot-1/.partial',
          '/repos/checkout.tickets/slot-2',
          '/repos/checkout.tickets/slot-3',
          '/repos/cart.tickets',
          '/repos/cart.auto-resolver',
          '/repos/checkout.tickets/PAY-0',
          '/home/dev/projects/tillerly/.git',
          '/home/dev/shop/.git',
        ]),
      ).concat(rows('write', 'name', ['.git']), NO_READ),
    );
  });

  test('Given the planner, then it writes nothing of the home and reads what no session reads', () => {
    expect(sandboxes.denialsOf(PLANNER, place)).toStrictEqual(
      rows('write', 'path', ['/home/dev', '/home/dev/.tillerly']).concat(
        rows('write', 'name', ['.git']),
        NO_READ,
      ),
    );
  });

  test('Given a session that runs no command, then its file tools are denied the data directory and what no session reads all the same', () => {
    expect(sandboxes.denialsOf(TRIAGE, place)).toStrictEqual(
      rows('write', 'path', ['/home/dev/.tillerly']).concat(NO_READ),
    );
  });
});

describe('RunSandboxUtils.addDirsRefusalOf: never a folder it protects beside its working folder (D176)', () => {
  // The folders given beside a working folder, read against the policy's own rules and its clones.
  const refusalOf = (policy: Policy, addDirs: readonly string[]) =>
    sandboxes.addDirsRefusalOf({
      policy,
      addDirs,
      denials: sandboxes.denialsOf(policy, place),
      clones: place.clones,
    });

  test("Given a resolver given its slot's folder and its clone, then nothing is refused: the clone is given for its guidance, its writes denied all the same", () => {
    expect(refusalOf(RESOLVER, ['/repos/checkout.tickets/slot-1', '/repos/checkout'])).toBeNull();
  });

  test('Given a planner given the clones it reads, then nothing is refused: it writes nothing', () => {
    expect(refusalOf(PLANNER, ['/repos/checkout'])).toBeNull();
  });

  test("Given a resolver's clone, when its rules deny writing it, then the session's table still denies its writes: the exception is the guard's, never the rules'", () => {
    expect(sandboxes.denialsOf(RESOLVER, place)).toContainEqual({
      access: 'write',
      scope: 'path',
      target: '/repos/checkout',
    });
  });

  test.each([
    ['a folder inside a clone, which is no clone', RESOLVER, '/repos/checkout/packages'],
    ['a folder inside one it never writes', RESOLVER, '/repos/checkout.tickets/slot-2/PAY-9'],
    ['a folder of credentials', PLANNER, '/home/dev/.aws'],
    ['the data directory', TRIAGE, '/home/dev/.tillerly/plans/plan-1'],
  ])('Given %s, then the session is refused', (_what, policy, dir) => {
    expect(refusalOf(policy, [dir])).toStrictEqual(new ProtectedFolderAdded(dir));
  });

  test('Given a clone it may not read, then the session is refused: a clone is guarded by what it may not read', () => {
    const unreadable = '/home/dev/.aws/acme';
    expect(
      sandboxes.addDirsRefusalOf({
        policy: PLANNER,
        addDirs: [unreadable],
        denials: sandboxes.denialsOf(PLANNER, place),
        clones: [unreadable],
      }),
    ).toStrictEqual(new ProtectedFolderAdded(unreadable));
  });

  test("Given a folder beside the data directory whose name starts with it, then it is not within it: the Runner's clones are not its data", () => {
    expect(
      refusalOf(RESOLVER, ['/home/dev/.tillerly-clones/acme/checkout.tickets/slot-1']),
    ).toBeNull();
  });
});

describe('RunSandboxUtils.modeOf: which sandbox a policy runs in (D133)', () => {
  test('Given the triage, the resolver and the planner, when their modes are asked, then the first has none, the resolver is confined and the planner reads only', () => {
    expect([TRIAGE, RESOLVER, PLANNER].map((policy) => sandboxes.modeOf(policy))).toEqual([
      'none',
      'confined',
      'read_only',
    ]);
  });
});

describe('The names no session reads (D113), as a rule of any folder reads them', () => {
  // As the session's rows are written, blind to case, and as the tools' rule
  // (`Read(//**/<name>)`) and the sandbox's (`/**/<name>`) read them.
  const names = sandboxes
    .denialsOf(RESOLVER, place)
    .filter(({ access, scope }) => access === 'read' && scope === 'name')
    .map(({ target }) => target);
  const denied = (path: string) => names.some((name) => matchesGlob(path, `/**/${name}`));

  test('Given a .env spelt in another case, as a disk blind to case opens it, then it is denied: .ENV, .Env.Local, .ENVRC, .ENV.EXAMPLES', () => {
    expect(
      [
        '/repos/shop/.ENV',
        '/repos/shop/.Env.Local',
        '/repos/shop/.ENV.PRODUCTION',
        '/repos/shop/.ENVRC',
        '/repos/shop/.ENV.EXAMPLES',
      ].filter((path) => !denied(path)),
    ).toEqual([]);
  });

  test('Given .env.example in another case, then it is not denied: it holds no secret', () => {
    expect(['/repos/shop/.ENV.EXAMPLE', '/repos/shop/.Env.Example'].filter(denied)).toEqual([]);
  });

  test("Given a .env, its variants and direnv's .envrc, in any folder, when a session would read them, then every one is denied", () => {
    expect(
      [
        '/home/dev/projects/tillerly/apps/api/.env',
        '/repos/shop/.env.local',
        '/repos/shop/.env.production',
        '/repos/shop/.env.development.local',
        '/repos/shop/.env.e2e',
        '/repos/shop/.env.ex',
        '/repos/shop/.env.exampl',
        '/repos/shop/.env.examples',
        '/repos/shop/.env.example.local',
        '/repos/shop/.envrc',
      ].filter((path) => !denied(path)),
    ).toEqual([]);
  });

  test('Given .env.example, and names that only look like a .env, when a session would read them, then none is denied', () => {
    expect(
      [
        '/repos/shop/.env.example',
        '/repos/shop/config/.env.example',
        '/repos/shop/x.env',
        '/repos/shop/.envx',
      ].filter(denied),
    ).toEqual([]);
  });
});

import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { OwnerRef } from '../../src/tenancy/tenancy.interface';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { ProcessUtils } from '@runner/src/common/utils/process.utils';
import type { CodeHost } from '../../src/connectors/code-hosts/code-host.port';
import { CodeHostsService } from '../../src/connectors/code-hosts/code-hosts.service';
import type {
  BranchQuery,
  PullRequest,
  CodeHostRepository,
  RepositoryQuery,
} from '../../src/connectors/code-hosts/code-hosts.interface';
import type { ConnectorsService } from '../../src/connectors/connectors.service';
import type { TicketTrackersService } from '../../src/connectors/trackers/ticket-trackers.service';
import { PrismaTransactions } from '../../src/prisma/prisma-transactions';
import { TransactionPauseUtils } from '../../src/prisma/utils/transaction-pause.utils';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { PrismaProjectRepository } from '../../src/projects/prisma/prisma-project.repository';
import { ProjectMapper } from '../../src/projects/project.mapper';
import { ProjectsService } from '../../src/projects/projects.service';
import { importBodySchema, updateProjectBodySchema } from '../../src/projects/projects.validators';
import { ProjectRulesUtils } from '../../src/projects/utils/project-rules.utils';
import { RepositoryScannerUtils } from '@runner/src/projects/utils/repository-scanner.utils';
import { ScanPlanUtils } from '../../src/projects/utils/scan-plan.utils';
import { ScheduleUtils } from '../../src/triage-schedules/utils/schedule.utils';
import { TriageScheduleMapper } from '../../src/triage-schedules/triage-schedule.mapper';
import { PrismaMemberSettingRepository } from '../../src/settings/prisma/prisma-member-setting.repository';
import { SettingMapper } from '../../src/settings/setting.mapper';
import { SettingsService } from '../../src/settings/settings.service';
import { WorkspaceRulesUtils } from '../../src/settings/utils/workspace-rules.utils';
import { addMember, developer, migratedDatabase, tenancyOver, type TestDatabase } from './database';
import { gitUtils } from '@runner/test/common/runner-utils';
import { RealPathUtils } from '@runner/src/projects/utils/real-path.utils';
import { FileFailureUtils } from '@runner/src/common/utils/file-failure.utils';
import { PauseUtils } from '@runner/src/common/utils/pause.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { RepositoryUrlUtils } from '../../src/common/utils/repository-url.utils';
import { BITBUCKET_REMOTE } from '../../src/providers/atlassian/code-host/bitbucket.constants';
import type { ConnectorView } from '../../src/connectors/connectors.types';

// On a migrated PostgreSQL database: where all of a member's projects come from, the projects
// moving with it, and the import of repositories of the code host. The code host is a
// double that answers what it holds; everything else is the real thing.

let db: TestDatabase;
let folder: string;
// One for the whole service, as Nest provides it: a repository joins the transaction it holds.
let transactions: PrismaTransactions;
const processes = new ProcessUtils(new PauseUtils());

// What the member's code host credential reads.
const onCodeHost = new Map<string, CodeHostRepository>(
  ['alpha', 'beta', 'gamma'].map((name) => [
    `acme/${name}`,
    {
      slug: `acme/${name}`,
      name,
      remoteUrl: `https://bitbucket.org/acme/${name}.git`,
      mainBranch: 'main',
      updatedOn: '2026-10-09T10:00:00Z',
    },
  ]),
);

// Run while the code host answers: a change the member makes meanwhile.
let whileAnswering: () => Promise<unknown> = () => Promise.resolve();

// The open pull requests of the repository, as the code host answers them: none unless a test says.
let openPullRequests: PullRequest[] = [];
let openPullRequestsRead = (): Promise<PullRequest[]> => Promise.resolve(openPullRequests);

// An open pull request from a branch to master.
const openFrom = (id: number, sourceBranch: string): PullRequest => ({
  id,
  title: `PR ${id}`,
  state: 'open',
  sourceBranch,
  destinationBranch: 'master',
  author: null,
  authorIds: [],
  createdOn: null,
  updatedOn: null,
  mergeCommit: null,
  headCommit: null,
});

// The searches of a repository's branches, and of the repositories, the code host was asked.
const branchSearches: BranchQuery[] = [];
const repositorySearches: RepositoryQuery[] = [];

const host = {
  connectorKey: 'bitbucket',
  name: 'Bitbucket',
  remote: BITBUCKET_REMOTE,
  listBranches: (_owner: unknown, query: BranchQuery) => {
    branchSearches.push(query);
    return Promise.resolve({
      branches: [{ name: 'master', committedOn: '2026-11-02T09:00:00Z' }],
      nextCursor: 'after-master',
    });
  },
  // The repository's open pull requests, whose source branches the branches name (D136).
  listOpenPullRequests: () => openPullRequestsRead(),
  listRepositories: (_owner: unknown, query: RepositoryQuery) => {
    repositorySearches.push(query);
    return Promise.resolve({ repositories: [...onCodeHost.values()], nextCursor: 'after-gamma' });
  },
  getRepository: async (_owner: unknown, slug: string) => {
    await whileAnswering();
    return onCodeHost.get(slug) ?? Promise.reject(new Error(`${slug} not found`));
  },
} as unknown as CodeHost;

const settingMapper = new SettingMapper();
const settings = () =>
  new SettingsService(
    new PrismaMemberSettingRepository(db.prisma, settingMapper, transactions),
    settingMapper,
    new WorkspaceRulesUtils(),
    tenancyOver(db.prisma).members,
  );

const projects = () =>
  new ProjectsService(
    new PrismaProjectRepository(
      db.prisma,
      new ProjectMapper(new ScheduleUtils(), new TriageScheduleMapper()),
      new PrismaErrorsUtils(),
      transactions,
    ),
    new ProjectMapper(new ScheduleUtils(), new TriageScheduleMapper()),
    settings(),
    new CodeHostsService([host], new RepositoryUrlUtils()),
    {
      integrated: () => Promise.resolve([]),
      // The member's credential is on the code host's connector, and on no other.
      list: () =>
        Promise.resolve([
          { key: 'bitbucket', credential: { expiry: { state: 'none' }, status: 'ok' } },
          { key: 'jira', credential: null },
        ]),
    } as unknown as ConnectorsService,
    {
      siteUrlOf: () => null,
      ticketUrlTemplateOfConnection: () => null,
      // No change here names a Tickets connector: no project, nothing refused.
      projectKeyOf: () => null,
      projectKeyRefusalOf: () => null,
    } as unknown as TicketTrackersService,
    new ScheduleUtils(),
    new ProjectRulesUtils(new ScheduleUtils()),
    new ScanPlanUtils(),
    transactions,
  );

// A listing of the member's folder as it runs: their Runner lists it, told the folders
// of their projects, and the API saves what it found.
const scanOf = async (
  owner: OwnerRef,
  scanner = new RepositoryScannerUtils(
    gitUtils(processes),
    new RealPathUtils(new FileFailureUtils()),
    new OptionalUtils(),
  ),
) =>
  projects().recordScan(owner, await scanner.listed(folder, await projects().placedPathsOf(owner)));

// A clone of acme/<name> in the member's folder.
const cloneIn = async (name: string): Promise<void> => {
  await mkdir(join(folder, name), { recursive: true });
  for (const args of [
    ['init', '-q', join(folder, name)],
    ['-C', join(folder, name), 'remote', 'add', 'origin', `git@bitbucket.org:acme/${name}.git`],
  ]) {
    await processes.execFile({ file: 'git', args, timeoutMs: 10_000 });
  }
};

// The member's projects as stored, by repository.
const stored = async () =>
  Object.fromEntries(
    (
      await db.prisma.project.findMany({
        where: { memberId: developer.memberId },
        select: {
          codeHostRepo: true,
          path: true,
          present: true,
          enabled: true,
          remoteUrl: true,
        },
      })
    ).map(({ codeHostRepo, ...project }) => [codeHostRepo, project]),
  );

beforeAll(async () => {
  db = await migratedDatabase();
  transactions = new PrismaTransactions(
    db.prisma,
    new PrismaErrorsUtils(),
    new TransactionPauseUtils(),
  );
  folder = await mkdtemp(join(tmpdir(), 'atw-import-'));
  await cloneIn('alpha');
  await settings().updateWorkspace(developer, { reposRoot: folder });
});

afterAll(async () => {
  await db.close();
  await rm(folder, { recursive: true, force: true });
});

describe("Where a member's projects come from, and the import", () => {
  test('Given a member who never chose, when they import, then it is refused: their projects come from their folder', async () => {
    expect((await settings().getWorkspace(developer)).projectsSource).toBe('folder');
    await scanOf(developer);

    await expect(
      projects().import(developer, { codeHost: 'bitbucket', repositories: ['acme/beta'] }),
    ).rejects.toMatchObject({ code: 'PROJECTS_FROM_FOLDER' });
    expect(Object.keys(await stored())).toEqual(['acme/alpha']);
  });

  test('Given a member of the folder, when they choose their code host, then their projects lose their path and are present, and the folder is no longer scanned', async () => {
    await db.prisma.project.updateMany({
      where: { memberId: developer.memberId },
      data: { present: false },
    });

    expect(await projects().setSource(developer, { source: 'code_host' })).toEqual({
      reposRoot: folder,
      projectsSource: 'code_host',
    });

    expect((await stored())['acme/alpha']).toMatchObject({ path: null, present: true });
    expect(await projects().scanRefusal(developer)).toMatchObject({
      code: 'PROJECTS_FROM_CODE_HOST',
    });
  });

  test('Given a member of the code host, when the repositories to import are listed, then the code host they have a credential on is asked for its first page, the one they have already names its project, and the cursor of the next page is told', async () => {
    const alpha = await db.prisma.project.findFirstOrThrow({
      where: { memberId: developer.memberId, codeHostRepo: 'acme/alpha' },
      select: { id: true },
    });

    repositorySearches.length = 0;

    const page = await projects().importable(developer, { query: '' });

    expect(repositorySearches).toEqual([{ query: '', cursor: null }]);
    expect(page.nextCursor).toBe('after-gamma');
    // The code host it was read on, the one the member has a credential on.
    expect(page.codeHost).toBe('bitbucket');
    expect(page.codeHosts).toEqual([{ key: 'bitbucket', name: 'Bitbucket', state: 'untested' }]);
    expect(page.repositories.map(({ slug, projectId }) => [slug, projectId])).toEqual([
      ['acme/alpha', alpha.id],
      ['acme/beta', null],
      ['acme/gamma', null],
    ]);
  });

  test('Given a member of the code host, when they import a repository they have and one they do not, twice at once, then each is one project: the new one disabled, with no path, its remote as the code host gave it', async () => {
    const body = importBodySchema.parse({
      codeHost: 'bitbucket',
      repositories: ['acme/alpha', 'acme/beta', 'acme/beta'],
    });

    const results = await Promise.all([
      projects().import(developer, body),
      projects().import(developer, body),
    ]);

    expect(results.map((result) => result.imported)).toEqual([2, 2]);
    expect(results.reduce((sum, result) => sum + result.added, 0)).toBe(1);
    expect(await stored()).toEqual({
      'acme/alpha': expect.objectContaining({ path: null, present: true }),
      'acme/beta': {
        path: null,
        present: true,
        enabled: false,
        remoteUrl: 'https://bitbucket.org/acme/beta.git',
      },
    });
  });

  test('Given a repository the code host does not answer, when it is imported, then nothing is saved', async () => {
    await expect(
      projects().import(developer, {
        codeHost: 'bitbucket',
        repositories: ['acme/gamma', 'acme/missing'],
      }),
    ).rejects.toThrow('acme/missing not found');

    expect(Object.keys(await stored()).sort()).toEqual(['acme/alpha', 'acme/beta']);
  });

  test('Given a repository whose main branch the code host does not name, when it is imported again, then its project keeps the base branch it had', async () => {
    await db.prisma.project.updateMany({
      where: { memberId: developer.memberId, codeHostRepo: 'acme/beta' },
      data: { baseBranch: 'develop' },
    });
    onCodeHost.set('acme/beta', { ...onCodeHost.get('acme/beta')!, mainBranch: null });

    await projects().import(developer, { codeHost: 'bitbucket', repositories: ['acme/beta'] });

    expect(
      await db.prisma.project.findFirstOrThrow({
        where: { memberId: developer.memberId, codeHostRepo: 'acme/beta' },
        select: { baseBranch: true },
      }),
    ).toEqual({ baseBranch: 'develop' });
  });

  test('Given a member who chooses their folder while the code host answers an import, when the import writes, then it is refused and nothing is saved', async () => {
    whileAnswering = () => projects().setSource(developer, { source: 'folder' });
    try {
      await expect(
        projects().import(developer, { codeHost: 'bitbucket', repositories: ['acme/gamma'] }),
      ).rejects.toMatchObject({ code: 'PROJECTS_FROM_FOLDER' });
    } finally {
      whileAnswering = () => Promise.resolve();
    }
    expect(Object.keys(await stored()).sort()).toEqual(['acme/alpha', 'acme/beta']);
    await projects().setSource(developer, { source: 'code_host' });
  });

  test('Given a member of the code host, when they choose their folder, then their projects are not present until the scan finds their clones; one with no clone stays, not present', async () => {
    await projects().setSource(developer, { source: 'folder' });
    expect(await stored()).toMatchObject({
      'acme/alpha': { path: null, present: false },
      'acme/beta': { path: null, present: false },
    });

    expect(await scanOf(developer)).toMatchObject({ found: 1, added: 0, skipped: 0 });

    expect(await stored()).toMatchObject({
      'acme/alpha': { path: join(folder, 'alpha'), present: true },
      'acme/beta': { path: null, present: false },
    });
  });

  test('Given a member of the folder, when they choose their folder again, then the projects the scan found stay present', async () => {
    await projects().setSource(developer, { source: 'folder' });

    expect((await stored())['acme/alpha']).toMatchObject({ present: true });
  });
});

// A scanner whose reading of git takes long enough for the member to choose their code host.
class SwitchingScanner extends RepositoryScannerUtils {
  override async baseBranchOf(path: string): Promise<string | null> {
    await projects().setSource(developer, { source: 'code_host' });
    return super.baseBranchOf(path);
  }
}

describe('A change of source during a scan', () => {
  test('Given a member of the folder who chooses their code host while git is read, when the scan writes, then it is refused and no project is given a path', async () => {
    await projects().setSource(developer, { source: 'folder' });

    await expect(
      scanOf(
        developer,
        new SwitchingScanner(
          gitUtils(processes),
          new RealPathUtils(new FileFailureUtils()),
          new OptionalUtils(),
        ),
      ),
    ).rejects.toMatchObject({
      code: 'PROJECTS_FROM_CODE_HOST',
    });

    expect((await stored())['acme/alpha']).toMatchObject({ path: null, present: true });
  });
});

describe('The source of the projects in PostgreSQL', () => {
  test('Given a source that is neither the folder nor the code host, when it is written, then PostgreSQL refuses it', async () => {
    await expect(
      db.prisma.$executeRawUnsafe(
        `UPDATE "members_settings" SET "projects_source" = 'both' WHERE "member_id" = '${developer.memberId}'`,
      ),
    ).rejects.toThrow(/violates check constraint "members_settings_projects_source_check"/);
  });
});

describe('The body of an import', () => {
  test('Given a slug with a segment of dots, or with no owner, when the body is read, then it is refused', () => {
    for (const slug of ['acme/..', '../user', 'payments-api', 'acme/pay ments', 'acme//x']) {
      expect(
        importBodySchema.safeParse({ codeHost: 'bitbucket', repositories: [slug] }).success,
        slug,
      ).toBe(false);
    }
    expect(
      importBodySchema.safeParse({ codeHost: 'bitbucket', repositories: ['acme/v1.2-api_x'] })
        .success,
    ).toBe(true);
    // An import names its code host.
    expect(importBodySchema.safeParse({ repositories: ['acme/v1.2-api_x'] }).success).toBe(false);
  });
});

describe('The code hosts an import may read', () => {
  test('Given credentials expired, refused, failing a test that could not read with them, working, never tested, and none, when the import’s code hosts are asked, then every one with a credential is offered, each with how its last test went (D229)', () => {
    const connector = (key: string, status: string, credential: object | null) =>
      ({ key, status, credential }) as unknown as ConnectorView;

    const offered = new ProjectRulesUtils(new ScheduleUtils()).credentialedConnectors([
      connector('expired', 'ok', { expiry: { state: 'expired' }, status: 'ok' }),
      connector('refused', 'error', { expiry: { state: 'none' }, status: 'error' }),
      connector('unreadable', 'error', { expiry: { state: 'none' }, status: 'unknown' }),
      connector('refusedOnly', 'unknown', { expiry: { state: 'none' }, status: 'error' }),
      connector('working', 'ok', { expiry: { state: 'ok' }, status: 'ok' }),
      connector('untested', 'unknown', { expiry: { state: 'none' }, status: 'unknown' }),
      connector('none', 'unknown', null),
    ]);

    expect(offered).toEqual([
      { key: 'expired', state: 'failing' },
      { key: 'refused', state: 'failing' },
      { key: 'unreadable', state: 'failing' },
      { key: 'refusedOnly', state: 'failing' },
      { key: 'working', state: 'working' },
      { key: 'untested', state: 'untested' },
    ]);
  });
});

describe('The base branch a member chooses (D120)', () => {
  const alphaId = async () =>
    (
      await db.prisma.project.findFirstOrThrow({
        where: { memberId: developer.memberId, codeHostRepo: 'acme/alpha' },
        select: { id: true },
      })
    ).id;

  const baseBranchesOf = async (id: string) => {
    const { baseBranch, detectedBaseBranch, chosenBaseBranch } = await projects().get(
      developer,
      id,
    );
    return { baseBranch, detectedBaseBranch, chosenBaseBranch };
  };

  test('Given a project, when its branches are searched, then its code host is asked for its repository’s, by the words typed', async () => {
    branchSearches.length = 0;

    const view = await projects().branches(developer, await alphaId(), { query: 'mas' });

    expect(branchSearches).toEqual([{ repo: 'acme/alpha', query: 'mas', cursor: null }]);
    expect(view).toEqual({
      branches: [{ name: 'master', committedOn: '2026-11-02T09:00:00Z', pullRequestId: null }],
      nextCursor: 'after-master',
    });
  });

  test('Given an open pull request of a branch found, and one of another branch, when the branches are searched, then the branch names its own and only its own (D136)', async () => {
    openPullRequests = [openFrom(3, 'feature/other'), openFrom(7, 'master')];

    const view = await projects().branches(developer, await alphaId(), { query: 'mas' });
    openPullRequests = [];

    expect(view.branches).toEqual([
      { name: 'master', committedOn: '2026-11-02T09:00:00Z', pullRequestId: 7 },
    ]);
  });

  test('Given open pull requests the code host does not read, when the branches are searched, then the branches still come, naming none (D136): the base branch never waits on them', async () => {
    openPullRequestsRead = () => Promise.reject(new Error('the token reads no pull request'));

    const view = await projects().branches(developer, await alphaId(), { query: 'mas' });
    openPullRequestsRead = () => Promise.resolve(openPullRequests);

    expect(view.branches).toEqual([
      { name: 'master', committedOn: '2026-11-02T09:00:00Z', pullRequestId: null },
    ]);
  });

  test('Given the cursor of a next page, when the branches are searched again, then the code host is asked from it', async () => {
    branchSearches.length = 0;

    await projects().branches(developer, await alphaId(), { query: 'mas', cursor: 'after-master' });

    expect(branchSearches).toEqual([{ repo: 'acme/alpha', query: 'mas', cursor: 'after-master' }]);
  });

  test('Given another member’s project, when its branches are searched, then it is not found and the code host is not asked', async () => {
    branchSearches.length = 0;
    const teammate = { ...developer, memberId: await addMember(db.prisma, 'branch-teammate') };

    await expect(
      projects().branches(teammate, await alphaId(), { query: '' }),
    ).rejects.toMatchObject({ code: 'PROJECT_NOT_FOUND' });
    expect(branchSearches).toEqual([]);
  });

  test('Given a branch its member chose, when the folder is listed and the repository imported again, then it stays the base branch while the detected one is refreshed; chosen back to none, the detected one is', async () => {
    const id = await alphaId();
    await db.prisma.project.update({ where: { id }, data: { baseBranch: 'develop' } });
    await projects().setSource(developer, { source: 'folder' });

    await projects().update(developer, id, { chosenBaseBranch: 'master' });
    await scanOf(developer);

    expect(await baseBranchesOf(id)).toEqual({
      baseBranch: 'master',
      detectedBaseBranch: 'develop',
      chosenBaseBranch: 'master',
    });

    await projects().setSource(developer, { source: 'code_host' });
    await projects().import(developer, { codeHost: 'bitbucket', repositories: ['acme/alpha'] });

    expect(await baseBranchesOf(id)).toEqual({
      baseBranch: 'master',
      detectedBaseBranch: 'main',
      chosenBaseBranch: 'master',
    });

    await projects().update(developer, id, { chosenBaseBranch: null });

    expect(await baseBranchesOf(id)).toEqual({
      baseBranch: 'main',
      detectedBaseBranch: 'main',
      chosenBaseBranch: null,
    });
  });

  test('Given a change that does not name the base branch, when it is saved, then the chosen one is kept', async () => {
    const id = await alphaId();
    await projects().update(developer, id, { chosenBaseBranch: 'master' });

    await projects().update(developer, id, { followComments: true });

    expect((await baseBranchesOf(id)).chosenBaseBranch).toBe('master');
  });

  test('Given a branch git would not take, when the body is read, then it is refused', () => {
    for (const branch of ['--orphan', 'a..b', 'main@{1}', 'release/', '', 'x'.repeat(256)]) {
      expect(updateProjectBodySchema.safeParse({ chosenBaseBranch: branch }).success, branch).toBe(
        false,
      );
    }
    for (const branch of ['master', 'release/v1+hotfix', null]) {
      expect(updateProjectBodySchema.safeParse({ chosenBaseBranch: branch }).success).toBe(true);
    }
  });
});

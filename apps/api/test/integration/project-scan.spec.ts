import { PrismaTransactions } from '../../src/prisma/prisma-transactions';
import { TransactionPauseUtils } from '../../src/prisma/utils/transaction-pause.utils';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { mkdir, mkdtemp, rename, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { ProcessUtils } from '@runner/src/common/utils/process.utils';
import type { CodeHost } from '../../src/connectors/code-hosts/code-host.port';
import { CodeHostsService } from '../../src/connectors/code-hosts/code-hosts.service';
import { BITBUCKET_REMOTE } from '../../src/providers/atlassian/code-host/bitbucket.constants';
import type { ConnectorsService } from '../../src/connectors/connectors.service';
import type { TicketTrackersService } from '../../src/connectors/trackers/ticket-trackers.service';
import { PrismaProjectRepository } from '../../src/projects/prisma/prisma-project.repository';
import { ProjectMapper } from '../../src/projects/project.mapper';
import { ProjectScansService } from '../../src/projects/project-scans.service';
import { MAX_LISTED_REPOSITORIES } from '@tillerly/runner/protocol/projects/projects.constants';
import { folderScanSchema } from '@tillerly/runner/protocol/projects/projects.validators';
import { ProjectsService } from '../../src/projects/projects.service';
import { ProjectRulesUtils } from '../../src/projects/utils/project-rules.utils';
import { RepositoryScannerUtils } from '@runner/src/projects/utils/repository-scanner.utils';
import { ScanPlanUtils } from '../../src/projects/utils/scan-plan.utils';
import { ScheduleUtils } from '../../src/triage-schedules/utils/schedule.utils';
import { TriageScheduleMapper } from '../../src/triage-schedules/triage-schedule.mapper';
import { RunnerPresenceService } from '../../src/runners/runner-presence.service';
import type { RunnerRepository } from '../../src/runners/runner.repository';
import type { PairedRunnerRef, RunnerAsk } from '../../src/runners/runners.interface';
import { RunnerOwnersService } from '../../src/runners/runner-owners.service';
import type { RunnerScanBody } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.types';
import type { FolderScan } from '@tillerly/runner/protocol/projects/projects.types';
import { DEVELOPMENT_SEED } from '../../src/tenancy/tenancy.constants';
import { personalTenantOf } from './tenant-rows';
import { RunnerAnswerUtils } from '../../src/runners/utils/runner-answer.utils';
import type { SettingsService } from '../../src/settings/settings.service';
import type { OwnerRef } from '../../src/tenancy/tenancy.interface';
import { addMember, developer, migratedDatabase, tenancyOver, type TestDatabase } from './database';
import { gitUtils } from '@runner/test/common/runner-utils';
import { RealPathUtils } from '@runner/src/projects/utils/real-path.utils';
import { FileFailureUtils } from '@runner/src/common/utils/file-failure.utils';
import { PauseUtils } from '@runner/src/common/utils/pause.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { RepositoryUrlUtils } from '../../src/common/utils/repository-url.utils';
import type { ScanResult } from '../../src/projects/projects.types';

// The listing of real git folders of two members, as their Runner lists it
// (`RepositoryScannerUtils.listed`, through `@runner/*`), saved by `ProjectsService.recordScan` on
// a migrated PostgreSQL database: each member gets their own projects; a second clone of a
// repository and one on no code host skipped, and staying so; a repository gone from the folder, or
// stored by another spelling of it (a symbolic link), marked missing; a clone renamed, or found in
// another folder, followed by its project; a listing of a folder the member left refused. And
// `ProjectScansService` over the real presence: a Runner not connected refused `RUNNER_OFFLINE`,
// one connected asked and its listing or its failure said, the asks answered in order, the tenant a
// listing is saved in.
//
// Also: a clone whose remote now names a repository the member's other project has is skipped, and
// the rest of the scan is written — its one transaction survives the refused move; the folder
// stored through a symbolic link seen kept present without `realpath`.
let db: TestDatabase;
// One for the whole service, as Nest provides it: a repository joins the transaction it holds.
let transactions: PrismaTransactions;
let folders: string;
let teammate: OwnerRef;
const reposRoots = new Map<string, string>();
const processes = new ProcessUtils(new PauseUtils());

// A clone in a member's folder: of the code host repository acme/<repository> unless it has none.
const repositoryIn = async (
  root: string,
  name: string,
  repository: string | null = name,
): Promise<void> => {
  await mkdir(join(root, name), { recursive: true });
  await processes.execFile({
    file: 'git',
    args: ['init', '-q', join(root, name)],
    timeoutMs: 10_000,
  });
  for (const remote of repository === null ? [] : [repository]) {
    await processes.execFile({
      file: 'git',
      args: [
        '-C',
        join(root, name),
        'remote',
        'add',
        'origin',
        `git@bitbucket.org:acme/${remote}.git`,
      ],
      timeoutMs: 10_000,
    });
  }
};

// Each member's projects, by name: whether each is still in their folder.
const presentOf = async (owner: OwnerRef): Promise<Record<string, boolean>> =>
  Object.fromEntries(
    (
      await db.prisma.project.findMany({
        where: { memberId: owner.memberId },
        select: { name: true, present: true },
      })
    ).map((project) => [project.name, project.present]),
  );

// A member's project of a code host repository, as stored.
const projectOf = (owner: OwnerRef, codeHostRepo: string) =>
  db.prisma.project.findFirstOrThrow({
    where: { memberId: owner.memberId, codeHostRepo },
    select: { id: true, name: true, path: true, present: true },
  });

// The scan over the real repository and a real folder of each member: the settings answer each
// member's folder (D45), and a remote of the code host names its repository.
const projects = () =>
  new ProjectsService(
    new PrismaProjectRepository(
      db.prisma,
      new ProjectMapper(new ScheduleUtils(), new TriageScheduleMapper()),
      new PrismaErrorsUtils(),
      transactions,
    ),
    new ProjectMapper(new ScheduleUtils(), new TriageScheduleMapper()),
    {
      getWorkspace: (owner: OwnerRef) =>
        Promise.resolve({
          reposRoot: reposRoots.get(owner.memberId) ?? null,
          projectsSource: 'folder',
        }),
    } as unknown as SettingsService,
    // Bitbucket, as it declares its remotes: the code host a scan recognizes.
    new CodeHostsService(
      [
        {
          connectorKey: 'bitbucket',
          remote: BITBUCKET_REMOTE,
        } as unknown as CodeHost,
      ],
      new RepositoryUrlUtils(),
    ),
    // What a scan never asks: connectors; a listing asks the tracker's site of none.
    {} as ConnectorsService,
    {
      siteUrlOf: () => null,
      ticketUrlTemplateOfConnection: () => null,
    } as unknown as TicketTrackersService,
    new ScheduleUtils(),
    new ProjectRulesUtils(new ScheduleUtils()),
    new ScanPlanUtils(),
    transactions,
  );

// The member's Runner as it lists their folder: where they set it, told the folders of
// their projects; the API saves what it found.
const scanner = new RepositoryScannerUtils(
  gitUtils(processes),
  new RealPathUtils(new FileFailureUtils()),
  new OptionalUtils(),
);
const scanOf = async (owner: OwnerRef): Promise<ScanResult> => {
  const service = projects();
  const listed = await scanner.listed(
    reposRoots.get(owner.memberId) ?? null,
    await service.placedPathsOf(owner),
  );
  return service.recordScan(owner, listed);
};

beforeAll(async () => {
  db = await migratedDatabase();
  transactions = new PrismaTransactions(
    db.prisma,
    new PrismaErrorsUtils(),
    new TransactionPauseUtils(),
  );
  teammate = {
    tenantId: developer.tenantId,
    memberId: await addMember(db.prisma, 'teammate'),
  };
  folders = await mkdtemp(join(tmpdir(), 'atw-scan-'));
  reposRoots.set(developer.memberId, join(folders, 'developer'));
  reposRoots.set(teammate.memberId, join(folders, 'teammate'));
  await repositoryIn(join(folders, 'developer'), 'alpha');
  await repositoryIn(join(folders, 'teammate'), 'beta');
  // The teammate has a clone of alpha too, a second one of it, and one on no code host.
  await repositoryIn(join(folders, 'teammate'), 'alpha');
  await repositoryIn(join(folders, 'teammate'), 'alpha-tmp', 'alpha');
  await repositoryIn(join(folders, 'teammate'), 'scratch', null);
});

afterAll(async () => {
  await db.close();
  await rm(folders, { recursive: true, force: true });
});

describe("A listing of a member's folder by their Runner, saved as their own projects (D45, D48)", () => {
  test("Given two members with folders of their own, when each scans, then each has their own projects — alpha twice, one each —, and neither marks the other's as missing", async () => {
    expect(await scanOf(developer)).toMatchObject({
      found: 1,
      added: 1,
      missing: 0,
      skipped: 0,
    });
    // beta, alpha; a second clone of alpha and a repository on no code host are skipped.
    expect(await scanOf(teammate)).toMatchObject({
      found: 4,
      added: 2,
      missing: 0,
      skipped: 2,
    });

    expect(await presentOf(developer)).toStrictEqual({ alpha: true });
    expect(await presentOf(teammate)).toStrictEqual({ alpha: true, beta: true });
    // Each saved with the code host its remote is on, beside its repository there.
    expect(
      await db.prisma.project.findMany({
        where: { memberId: teammate.memberId },
        select: { codeHost: true, codeHostRepo: true },
        orderBy: { codeHostRepo: 'asc' },
      }),
    ).toEqual([
      { codeHost: 'bitbucket', codeHostRepo: 'acme/alpha' },
      { codeHost: 'bitbucket', codeHostRepo: 'acme/beta' },
    ]);
    const listed = await projects().list(teammate);
    expect(listed.map((project) => project.name)).toEqual(['alpha', 'beta']);
    await expect(
      projects().get(developer, listed.find((project) => project.name === 'beta')?.id ?? ''),
    ).rejects.toMatchObject({ code: 'PROJECT_NOT_FOUND' });
  });

  test('Given the scan ran twice, when it runs again, then nothing is doubled and the clone it skipped stays skipped', async () => {
    expect(await scanOf(teammate)).toMatchObject({ found: 4, added: 0, skipped: 2 });
    expect(await db.prisma.project.count({ where: { memberId: teammate.memberId } })).toBe(2);
  });

  test("Given a repository removed from a member's folder, when that member scans, then it alone is marked as missing", async () => {
    await rm(join(folders, 'developer', 'alpha'), { recursive: true, force: true });

    const result = await scanOf(developer);

    expect(result).toMatchObject({ found: 0, added: 0, missing: 1 });
    expect(await presentOf(developer)).toStrictEqual({ alpha: false });
    expect(await presentOf(teammate)).toStrictEqual({ alpha: true, beta: true });
  });

  test("Given a repository stored by another spelling of the member's folder (through a symbolic link), when it is gone and the member scans, then it is marked missing too", async () => {
    await symlink(join(folders, 'developer'), join(folders, 'developer-link'));
    await db.prisma.project.create({
      data: {
        tenantId: developer.tenantId,
        memberId: developer.memberId,
        name: 'gamma',
        path: join(folders, 'developer-link', 'gamma'),
        codeHost: 'bitbucket',
        codeHostRepo: 'acme/gamma',
      },
    });
    await scanOf(developer);

    expect(await presentOf(developer)).toMatchObject({ gamma: false });
  });

  test("Given a member renames a clone's folder, when they scan, then their project follows it: the same project, at its new path, present — nothing added, nothing missing", async () => {
    const before = await projectOf(teammate, 'acme/beta');
    await rename(join(folders, 'teammate', 'beta'), join(folders, 'teammate', 'beta-2'));

    expect(await scanOf(teammate)).toMatchObject({ added: 0, missing: 0, skipped: 2 });
    expect(await projectOf(teammate, 'acme/beta')).toEqual({
      id: before.id,
      name: 'beta-2',
      path: join(folders, 'teammate', 'beta-2'),
      present: true,
    });
  });

  test('Given a member points their settings at another folder with a clone of the same repository, when they scan, then their project moves there', async () => {
    const before = await projectOf(teammate, 'acme/alpha');
    reposRoots.set(teammate.memberId, join(folders, 'teammate-new'));
    await repositoryIn(join(folders, 'teammate-new'), 'alpha');

    expect(await scanOf(teammate)).toMatchObject({ found: 1, added: 0, skipped: 0 });
    expect(await projectOf(teammate, 'acme/alpha')).toEqual({
      id: before.id,
      name: 'alpha',
      path: join(folders, 'teammate-new', 'alpha'),
      present: true,
    });
  });

  test('Given a member who set another folder while their Runner listed the one they left, when its listing arrives, then it is refused SCAN_OF_ANOTHER_FOLDER and nothing of it is saved', async () => {
    const left = join(folders, 'developer');
    await repositoryIn(left, 'epsilon');
    const listed = await scanner.listed(left, await projects().placedPathsOf(developer));
    reposRoots.set(developer.memberId, join(folders, 'developer-new'));

    await expect(projects().recordScan(developer, listed))
      .rejects.toMatchObject({ code: 'SCAN_OF_ANOTHER_FOLDER' })
      .finally(async () => {
        reposRoots.set(developer.memberId, left);
        await rm(join(left, 'epsilon'), { recursive: true, force: true });
      });

    expect(await presentOf(developer)).not.toHaveProperty('epsilon');
  });

  test("Given a clone whose remote now names a repository the member's other project has, when they scan, then that clone is skipped and the rest of the scan is written: the scan's one transaction survives the refused move", async () => {
    const third: OwnerRef = {
      tenantId: developer.tenantId,
      memberId: await addMember(db.prisma, 'third'),
    };
    const root = join(folders, 'third');
    reposRoots.set(third.memberId, root);
    await repositoryIn(root, 'epsilon');
    await repositoryIn(root, 'zeta');
    await scanOf(third);
    // epsilon's folder goes, and zeta's remote now names epsilon: moving epsilon's project to zeta's
    // folder collides with zeta's project there.
    await rm(join(root, 'epsilon'), { recursive: true, force: true });
    await processes.execFile({
      file: 'git',
      args: [
        '-C',
        join(root, 'zeta'),
        'remote',
        'set-url',
        'origin',
        'git@bitbucket.org:acme/epsilon.git',
      ],
      timeoutMs: 10_000,
    });

    expect(await scanOf(third)).toMatchObject({
      found: 1,
      added: 0,
      missing: 1,
      skipped: 1,
    });
    expect(await presentOf(third)).toEqual({ epsilon: false, zeta: true });
  });
});

describe('The listing a Runner sends', () => {
  const listingOf = (remoteUrl: string) => ({
    outcome: 'listed',
    root: '/repos',
    repositories: [{ name: 'a', path: '/repos/a', remoteUrl, baseBranch: 'main' }],
    inFolder: [],
  });

  test.each([
    ['https://member:token@bitbucket.org/acme/a.git', 'https://bitbucket.org/acme/a.git'],
    ['https://x-token-auth:p@ss@bitbucket.org/acme/a.git', 'https://bitbucket.org/acme/a.git'],
    ['https://token@github.com/acme/a.git', 'https://github.com/acme/a.git'],
    ['ssh://git:secret@host.example/acme/a.git', 'ssh://git@host.example/acme/a.git'],
    ['ssh://git@host.example:22/acme/a.git', 'ssh://git@host.example:22/acme/a.git'],
    ['git@bitbucket.org:acme/a.git', 'git@bitbucket.org:acme/a.git'],
  ])(
    'Given a remote %s, when the API reads the listing, then it keeps %s: no credential is stored',
    (remoteUrl, kept) => {
      expect(folderScanSchema.parse(listingOf(remoteUrl))).toMatchObject({
        repositories: [{ remoteUrl: kept }],
      });
    },
  );

  test('Given a listing of more repositories than one holds, when the API reads it, then it is refused', () => {
    const repository = { name: 'a', path: '/repos/a', remoteUrl: null, baseBranch: null };
    const listing = {
      ...listingOf('git@bitbucket.org:acme/a.git'),
      repositories: Array.from({ length: MAX_LISTED_REPOSITORIES + 1 }, () => repository),
    };

    expect(folderScanSchema.safeParse(listing).success).toBe(false);
  });
});

describe("ProjectScansService: a listing asked of the person's Runner, and its answer (D85)", () => {
  let presence: RunnerPresenceService;
  let owners: RunnerOwnersService;
  // The member in their own tenant (D174): the same person, the same folder, other projects.
  let alone: OwnerRef;
  const asked: RunnerAsk[] = [];
  const scans = () =>
    new ProjectScansService(
      projects(),
      presence,
      owners,
      new RunnerAnswerUtils(),
      new ProjectMapper(new ScheduleUtils(), new TriageScheduleMapper()),
    );
  // The Runner of the member's person.
  const runner: PairedRunnerRef = {
    runnerId: 'runner-developer',
    userId: DEVELOPMENT_SEED.userId,
    name: 'mac',
  };
  // What the Runner reports: the listing, the ask it answers and the tenant that asked.
  const scanned = (
    scan: FolderScan,
    askedAt: Date | null,
    tenantId: string | null = developer.tenantId,
  ): RunnerScanBody => ({ scan, askedAt, tenantId });

  beforeAll(async () => {
    owners = new RunnerOwnersService(tenancyOver(db.prisma).members, new OptionalUtils());
    presence = new RunnerPresenceService(
      { seen: () => Promise.resolve() } as unknown as RunnerRepository,
      owners,
      new ErrorUtils(),
      new OptionalUtils(),
    );
    presence.asks.subscribe((ask) => asked.push(ask));
    const tenantId = await personalTenantOf(db.prisma, DEVELOPMENT_SEED.userId);
    const { id } = await db.prisma.member.findFirstOrThrow({
      where: { tenantId },
      select: { id: true },
    });
    alone = { tenantId, memberId: id };
  });

  afterEach(() => presence.left(runner));

  test("Given the member's Runner is not connected, when they ask for a listing, then it is refused RUNNER_OFFLINE and nothing is awaited", async () => {
    const service = scans();

    await expect(service.ask(developer)).rejects.toMatchObject({ code: 'RUNNER_OFFLINE' });
    expect(service.view(developer)).toEqual({
      answer: 'none',
      answeredAt: null,
      result: null,
      failure: null,
    });
  });

  test('Given their Runner connected, when they ask, then their Runner is asked and the answer awaited; once it reports the ask with what it found, that is saved and said, nothing awaited', async () => {
    const service = scans();
    presence.arrived(runner);
    await mkdir(join(folders, 'developer'), { recursive: true });
    await repositoryIn(join(folders, 'developer'), 'delta');

    await service.ask(developer);
    const ask = asked.at(-1);
    expect(ask).toMatchObject({
      userId: DEVELOPMENT_SEED.userId,
      tenantId: developer.tenantId,
      request: 'scan',
    });
    expect(service.view(developer).answer).toBe('waiting');

    const listed = await scanner.listed(
      join(folders, 'developer'),
      await projects().placedPathsOf(developer),
    );
    await service.reported(runner, scanned(listed, ask?.askedAt ?? null));

    expect(service.view(developer)).toMatchObject({
      answer: 'none',
      result: { added: 1 },
      failure: null,
    });
    expect(await presentOf(developer)).toMatchObject({ delta: true });
  });

  test('Given their Runner could not list the folder, when it reports so, then the page is told why, and nothing is saved', async () => {
    const service = scans();
    presence.arrived(runner);
    const before = await db.prisma.project.count({ where: { memberId: developer.memberId } });
    await service.ask(developer);

    await service.reported(
      runner,
      scanned(
        { outcome: 'failed', message: '/nowhere is not a folder' },
        asked.at(-1)?.askedAt ?? null,
      ),
    );

    expect(service.view(developer)).toEqual({
      answer: 'none',
      answeredAt: expect.any(String),
      result: null,
      failure: '/nowhere is not a folder',
    });
    expect(await db.prisma.project.count({ where: { memberId: developer.memberId } })).toBe(before);
  });

  const failed = (message: string) => ({ outcome: 'failed' as const, message });
  const later = () => new Promise((resolve) => setTimeout(resolve, 5));

  test('Given two asks, when the answer to the first lands after the answer to the second, then the second stays answered', async () => {
    const service = scans();
    presence.arrived(runner);
    await service.ask(developer);
    const first = asked.at(-1)?.askedAt ?? null;
    await later();
    await service.ask(developer);
    const second = asked.at(-1)?.askedAt ?? null;

    await service.reported(runner, scanned(failed('second'), second));
    await service.reported(runner, scanned(failed('first'), first));

    expect(service.view(developer).answer).toBe('none');
  });

  test('Given a Runner naming an ask later than any the API made, when it answers, then the next ask is awaited all the same', async () => {
    const service = scans();
    presence.arrived(runner);
    await service.ask(developer);
    await service.reported(runner, scanned(failed('early'), new Date(Date.now() + 3_600_000)));
    await later();

    await service.ask(developer);

    expect(service.view(developer).answer).toBe('waiting');
  });

  test('Given a member who set no folder, when they ask for a listing, then it is refused before their Runner is asked', async () => {
    const nobody: OwnerRef = {
      tenantId: developer.tenantId,
      memberId: await addMember(db.prisma, 'nobody'),
    };
    const count = asked.length;

    await expect(scans().ask(nobody)).rejects.toMatchObject({ code: 'REPOS_ROOT_NOT_SET' });
    expect(asked).toHaveLength(count);
  });

  test("Given a listing asked in the member's own tenant, when it is reported with that tenant, then it records that tenant's projects alone — the organization's are untouched", async () => {
    const service = scans();
    presence.arrived(runner);
    reposRoots.set(alone.memberId, join(folders, 'developer'));
    await repositoryIn(join(folders, 'developer'), 'epsilon');
    const before = await presentOf(developer);
    await service.ask(alone);
    const ask = asked.at(-1);

    const listed = await scanner.listed(
      join(folders, 'developer'),
      await projects().placedPathsOf(alone),
    );
    await service.reported(runner, scanned(listed, ask?.askedAt ?? null, alone.tenantId));

    expect(ask).toMatchObject({ tenantId: alone.tenantId, request: 'scan' });
    expect(service.view(alone)).toMatchObject({ answer: 'none', failure: null });
    expect(await presentOf(alone)).toMatchObject({ epsilon: true });
    expect(await presentOf(developer)).toEqual(before);
  });

  test('Given a Runner before E, which reports no tenant, when its listing arrives, then it is the tenant of the last scan asked of that person', async () => {
    const service = scans();
    presence.arrived(runner);
    await service.ask(alone);

    await service.reported(
      runner,
      scanned(failed('from an older Runner'), asked.at(-1)?.askedAt ?? null, null),
    );

    expect(service.view(alone)).toMatchObject({ answer: 'none', failure: 'from an older Runner' });
  });

  test('Given a listing naming a tenant the person is no member of, when it arrives, then it is refused TENANT_NOT_FOUND and nothing is recorded', async () => {
    const service = scans();

    await expect(
      service.reported(runner, scanned(failed('elsewhere'), null, 'tenant-of-nobody')),
    ).rejects.toMatchObject({ code: 'TENANT_NOT_FOUND' });
  });
});

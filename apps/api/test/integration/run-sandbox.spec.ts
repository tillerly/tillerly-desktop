import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { RefusedFolder, SandboxReport } from '@tillerly/runner/protocol/sandbox/sandbox.types';
import { ProjectMapper } from '../../src/projects/project.mapper';
import { TriageScheduleMapper } from '../../src/triage-schedules/triage-schedule.mapper';
import { ScheduleUtils } from '../../src/triage-schedules/utils/schedule.utils';
import type { RunOutcome } from '../../src/runs/runs.interface';
import { type RunRepositories, runRepositoriesOver } from '../runs/run-repositories';
import { DEFAULT_PROMPT } from '../runs/run-prompt-fixtures';
import { developer, migratedDatabase, type TestDatabase } from './database';

// A session's sandbox and the destinations of its commands, as the API records them from its Runner's
// result and its page reads them (D133), on a migrated PostgreSQL database.
let db: TestDatabase;
let runs: RunRepositories;
let resolverId: string;

beforeAll(async () => {
  db = await migratedDatabase();
  runs = runRepositoriesOver({
    prisma: db.prisma,
    writer: db.writer,
    projects: new ProjectMapper(new ScheduleUtils(), new TriageScheduleMapper()),
    transactions: db.transactions,
  });
  ({ id: resolverId } = await db.prisma.actor.create({
    data: { type: 'resolver', name: 'Resolver', description: '' },
    select: { id: true },
  }));
}, 60_000);

afterAll(() => db.close());

const REPORT: SandboxReport = {
  mode: 'confined',
  destinations: [
    {
      host: 'registry.npmjs.org',
      port: 443,
      connections: 184,
      firstAt: '2026-11-11T10:47:00.000Z',
      lastAt: '2026-11-11T10:49:00.000Z',
      refused: null,
    },
    {
      host: 'pypi.org',
      port: 443,
      connections: 12,
      firstAt: '2026-11-11T10:48:00.000Z',
      lastAt: '2026-11-11T10:48:30.000Z',
      refused: null,
    },
    {
      host: '127.0.0.1',
      port: 5432,
      connections: 1,
      firstAt: '2026-11-11T10:51:00.000Z',
      lastAt: '2026-11-11T10:51:00.000Z',
      refused: 'loopback',
    },
  ],
  otherDestinations: 3,
};

const outcomeWith = (
  sandbox: SandboxReport | null,
  refusedFolders: readonly RefusedFolder[] = [],
): RunOutcome => ({
  status: 'succeeded',
  finishedAt: new Date(),
  durationMs: 1000,
  numTurns: 3,
  costUsd: null,
  summary: 'done',
  error: null,
  failureKind: null,
  permissionDenials: null,
  sandbox,
  refusedFolders,
});

// A resolver's session started on Claude Code 2.1.280, as the dispatch starts it.
const runningSession = async (): Promise<string> => {
  const { id } = await db.prisma.run.create({
    data: {
      tenantId: developer.tenantId,
      memberId: developer.memberId,
      actorId: resolverId,
      slot: 1,
      trigger: 'manual',
    },
    select: { id: true },
  });
  await runs.lifecycle.start(id, {
    owner: developer,
    startedAt: new Date(),
    harnessKey: 'claude',
    harnessVersion: '2.1.280 (Claude Code)',
    // The Default prompt: the run records the revisions it ran, and its page says so.
    prompt: DEFAULT_PROMPT,
    model: 'sonnet',
    runTokenHash: 'a1b2c3',
  });
  return id;
};

describe('A session’s sandbox, recorded with its ending (D133)', () => {
  test('Given a confined session that ends with its sandbox’s report, when its page reads it, then it has its mode, its harness’s version, the prompt it ran, its destinations — the refused first, then by connections — and the others counted; a late ending adds none', async () => {
    // given
    const id = await runningSession();

    // when
    const first = await runs.lifecycle.finish(id, outcomeWith(REPORT));
    const late = await runs.lifecycle.finish(id, outcomeWith(REPORT));
    const detail = await runs.views.findDetail(developer, id, null);

    // then
    expect([first, late]).toEqual(['recorded', 'not_running']);
    expect(detail?.harnessVersion).toBe('2.1.280 (Claude Code)');
    expect(detail?.prompt).toEqual({
      kind: 'default',
      coreRevision: DEFAULT_PROMPT.coreRevision,
      instructionsRevision: DEFAULT_PROMPT.defaultInstructionsRevision,
    });
    expect(detail?.sandbox).toEqual({
      mode: 'confined',
      destinations: [REPORT.destinations[2], REPORT.destinations[0], REPORT.destinations[1]],
      otherDestinations: 3,
    });
  });

  test('Given a session whose Runner reported no sandbox, when its page reads it, then it has none', async () => {
    const id = await runningSession();

    await runs.lifecycle.finish(id, outcomeWith(null));

    expect((await runs.views.findDetail(developer, id, null))?.sandbox).toBeNull();
  });

  test('Given a session that ran no command, when its page reads it, then its sandbox is none, with no destination', async () => {
    const id = await runningSession();

    await runs.lifecycle.finish(
      id,
      outcomeWith({ mode: 'none', destinations: [], otherDestinations: 0 }),
    );

    expect((await runs.views.findDetail(developer, id, null))?.sandbox).toEqual({
      mode: 'none',
      destinations: [],
      otherDestinations: 0,
    });
  });

  test('Given a session refused a link and a tool’s folder, when its page reads it, then it has both, in the order its Runner named them, and a late ending adds none; one refused nothing has none (D206)', async () => {
    const refused: RefusedFolder[] = [
      { kind: 'link', path: '/Users/ada/shop/shared' },
      { kind: 'cache', path: '/Users/ada/.m2/repository' },
    ];
    const id = await runningSession();
    const free = await runningSession();

    await runs.lifecycle.finish(id, outcomeWith(null, refused));
    await runs.lifecycle.finish(id, outcomeWith(null, refused));
    await runs.lifecycle.finish(free, outcomeWith(null));

    expect((await runs.views.findDetail(developer, id, null))?.refusedFolders).toEqual(refused);
    expect((await runs.views.findDetail(developer, free, null))?.refusedFolders).toEqual([]);
  });

  test('Given a destination no TCP port names, or a sandbox’s mode without its count, when it is written, then PostgreSQL refuses it', async () => {
    const id = await runningSession();

    await expect(
      db.prisma.runHost.create({
        data: {
          runId: id,
          host: 'example.test',
          port: 0,
          connections: 1,
          firstAt: new Date(),
          lastAt: new Date(),
        },
      }),
    ).rejects.toThrow(/runs_hosts_port_check/);
    await expect(
      db.prisma.run.update({ where: { id }, data: { sandboxMode: 'confined' } }),
    ).rejects.toThrow(/runs_sandbox_report_check/);
  });
});

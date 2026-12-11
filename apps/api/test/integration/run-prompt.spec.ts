import { createPerson, createOrganization, deleteOrganization } from './tenant-rows';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { ProjectMapper } from '../../src/projects/project.mapper';
import type { OwnerRef } from '../../src/tenancy/tenancy.interface';
import { TriageScheduleMapper } from '../../src/triage-schedules/triage-schedule.mapper';
import { ScheduleUtils } from '../../src/triage-schedules/utils/schedule.utils';
import type { RunPrompt } from '../../src/runs/runs.interface';
import { type RunRepositories, runRepositoriesOver } from '../runs/run-repositories';
import {
  CORE_REVISION,
  DEFAULT_PROMPT,
  INSTRUCTIONS_REVISION,
  NO_PROMPT_RECORDED,
  versionPrompt,
} from '../runs/run-prompt-fixtures';
import { developer, migratedDatabase, type TestDatabase } from './database';
import { planningOver, type TestPlanning } from './planning-over';

// What a run records of the prompt it ran — the version of its owner's Custom prompt, or the
// Default instructions, and the revisions of the code's parts — written when it starts and read by its
// page; and what a plan's planner conversation records of the prompt it started with, on a migrated
// PostgreSQL database.
let db: TestDatabase;
let runs: RunRepositories;
let planning: TestPlanning;
let resolverId: string;

beforeAll(async () => {
  db = await migratedDatabase();
  runs = runRepositoriesOver({
    prisma: db.prisma,
    writer: db.writer,
    projects: new ProjectMapper(new ScheduleUtils(), new TriageScheduleMapper()),
    transactions: db.transactions,
  });
  planning = planningOver(db);
  ({ id: resolverId } = await db.prisma.actor.create({
    data: { type: 'resolver', name: 'Resolver', description: '' },
    select: { id: true },
  }));
}, 60_000);

afterAll(() => db.close());

// A Resolver prompt of the owner's, named, with one version: its id and its version's.
const versionOf = async (owner: OwnerRef, name: string) => {
  const prompt = await db.prisma.customPrompt.create({
    data: {
      tenantId: owner.tenantId,
      memberId: owner.memberId,
      actorType: 'resolver',
      name,
      draft: { create: { tenantId: owner.tenantId, text: 'Resolve {{repoName}}.' } },
    },
    select: { id: true },
  });
  const version = await db.prisma.promptVersion.create({
    data: {
      tenantId: owner.tenantId,
      promptId: prompt.id,
      memberId: owner.memberId,
      actorType: 'resolver',
      number: 1,
      text: 'Resolve {{repoName}}.',
    },
    select: { id: true },
  });
  return { promptId: prompt.id, versionId: version.id };
};

// A resolver's session of the owner, queued.
const queuedSession = async (owner: OwnerRef): Promise<string> =>
  (
    await db.prisma.run.create({
      data: {
        tenantId: owner.tenantId,
        memberId: owner.memberId,
        actorId: resolverId,
        slot: 1,
        trigger: 'manual',
      },
      select: { id: true },
    })
  ).id;

// The same, started as the dispatch starts it, with the prompt it runs.
const startedSession = async (owner: OwnerRef, prompt: RunPrompt): Promise<string> => {
  const id = await queuedSession(owner);
  await runs.lifecycle.start(id, {
    owner,
    startedAt: new Date(),
    harnessKey: 'claude',
    harnessVersion: null,
    prompt,
    model: 'sonnet',
    runTokenHash: 'a1b2c3',
  });
  return id;
};

const promptOf = async (id: string) => (await runs.views.findDetail(developer, id, null))?.prompt;

describe('The prompt a run ran, recorded when it starts', () => {
  test('Given a run started on the Default instructions, when its page reads it, then it ran the Default prompt, with the revisions of both parts', async () => {
    const id = await startedSession(developer, DEFAULT_PROMPT);

    expect(await promptOf(id)).toEqual({
      kind: 'default',
      coreRevision: CORE_REVISION,
      instructionsRevision: INSTRUCTIONS_REVISION,
    });
  });

  test('Given a run started on version 1 of a Resolver prompt, when its page reads it, then it names the prompt, its name and the version, with the revision of the core', async () => {
    const { promptId, versionId } = await versionOf(developer, 'Careful resolver');

    const id = await startedSession(developer, versionPrompt(versionId));

    expect(await promptOf(id)).toEqual({
      kind: 'version',
      promptId,
      name: 'Careful resolver',
      number: 1,
      coreRevision: CORE_REVISION,
    });
    expect(
      await db.prisma.run.findUniqueOrThrow({
        where: { id },
        select: { promptVersionId: true, defaultInstructionsRevision: true, customPrompt: true },
      }),
    ).toEqual({
      promptVersionId: versionId,
      defaultInstructionsRevision: null,
      customPrompt: false,
    });
  });

  test('Given a run of the first version, which recorded only that it ran a Custom prompt, when its page reads it, then it reads a run of the first version', async () => {
    const id = await queuedSession(developer);
    await db.prisma.run.update({
      where: { id },
      data: { status: 'succeeded', customPrompt: true },
    });

    expect(await promptOf(id)).toEqual({ kind: 'firstVersion' });
  });

  test('Given a run still queued, when its page reads it, then it has run no prompt yet: the Default prompt, with no revision', async () => {
    const id = await queuedSession(developer);

    expect(await promptOf(id)).toEqual({
      kind: 'default',
      coreRevision: null,
      instructionsRevision: null,
    });
  });

  test('Given a version no run of the code names, when a run records it, then PostgreSQL refuses it and the run stays queued', async () => {
    const id = await queuedSession(developer);

    await expect(
      runs.lifecycle.start(id, {
        owner: developer,
        startedAt: new Date(),
        harnessKey: 'claude',
        harnessVersion: null,
        prompt: versionPrompt('no-such-version'),
        model: 'sonnet',
        runTokenHash: 'a1b2c3',
      }),
    ).rejects.toThrow();
    expect(
      (await db.prisma.run.findUniqueOrThrow({ where: { id }, select: { status: true } })).status,
    ).toBe('queued');
  });

  test('Given an organization whose run ran a version of its member, when the organization is deleted, then the run and the version go with it', async () => {
    const organization = await createOrganization(db.prisma, { name: 'Gone with its runs' });
    const user = await createPerson(db.prisma, {
      email: 'gone-with-runs@example.com',
      name: 'Gone',
    });
    const member = await db.prisma.member.create({
      data: {
        tenantId: organization.id,
        tenantKind: 'organization',
        userId: user.id,
        role: 'member',
      },
      select: { id: true },
    });
    const owner = { tenantId: organization.id, memberId: member.id };
    const { versionId } = await versionOf(owner, 'Leaving');
    const id = await startedSession(owner, versionPrompt(versionId));

    await deleteOrganization(db.prisma, organization.id);

    expect(await db.prisma.run.count({ where: { id } })).toBe(0);
    expect(await db.prisma.promptVersion.count({ where: { id: versionId } })).toBe(0);
  });
});

describe('The prompt a planner conversation started with (plan_conversation_prompts)', () => {
  // A plan of the member's, with no conversation recorded.
  const planOf = async (title: string): Promise<string> =>
    (
      await db.prisma.plan.create({
        data: {
          tenantId: developer.tenantId,
          ownerId: developer.memberId,
          title,
        },
        select: { id: true },
      })
    ).id;

  test('Given a plan whose conversation recorded nothing, when a turn reads it, then the three are null', async () => {
    const planId = await planOf('Never started');

    expect((await runs.planWork.plannerTurn(planId))?.conversationPrompt).toEqual(
      NO_PROMPT_RECORDED,
    );
  });

  test('Given a conversation started on a version, then started again on the Default instructions, when a turn reads it, then it reads the last start: one row, replaced', async () => {
    const planId = await planOf('Started twice');
    const { versionId } = await versionOf(developer, 'Planner-ish');

    await planning.conversation.recordPrompt(planId, versionPrompt(versionId));
    const first = (await runs.planWork.plannerTurn(planId))?.conversationPrompt;
    await planning.conversation.recordPrompt(planId, DEFAULT_PROMPT);

    expect(first).toEqual(versionPrompt(versionId));
    expect((await runs.planWork.plannerTurn(planId))?.conversationPrompt).toEqual(DEFAULT_PROMPT);
    expect(await db.prisma.planConversationPrompt.count({ where: { planId } })).toBe(1);
  });
});

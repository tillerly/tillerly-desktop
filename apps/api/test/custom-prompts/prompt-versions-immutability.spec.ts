import { createPerson, createOrganization, deleteOrganization } from '../integration/tenant-rows';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { DEVELOPMENT_SEED } from '../../src/tenancy/tenancy.constants';
import type { OwnerRef } from '../../src/tenancy/tenancy.interface';
import { developer, migratedDatabase, type TestDatabase } from '../integration/database';

// prompt_versions_immutable: a version is never updated nor deleted, whoever writes — a run that
// used it reads it as it ran —; it goes only with its organization.
//
// A version's text, description and number updated, by Prisma and by raw SQL, refused
// `PROMPT_VERSION_IMMUTABLE`; its delete refused; its prompt's delete refused by the foreign key;
// an organization deleted taking its versions and its active row.

let db: TestDatabase;

// A Custom prompt of the owner's with one version, written as the repository writes them: its id and
// its version's.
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

beforeAll(async () => {
  db = await migratedDatabase();
}, 60_000);

afterAll(() => db.close());

describe('A prompt version on PostgreSQL', () => {
  test('Given a version, when its text, its description or its number is updated, then PostgreSQL refuses it, and it is as it was', async () => {
    const { versionId } = await versionOf(developer, 'Updated');

    await expect(
      db.prisma.promptVersion.update({ where: { id: versionId }, data: { text: 'Changed' } }),
    ).rejects.toThrow('PROMPT_VERSION_IMMUTABLE');
    await expect(
      db.prisma.promptVersion.updateMany({
        where: { id: versionId },
        data: { description: 'Later' },
      }),
    ).rejects.toThrow('PROMPT_VERSION_IMMUTABLE');
    await expect(
      db.prisma.$executeRaw`UPDATE "prompt_versions" SET "number" = 2 WHERE "id" = ${versionId}`,
    ).rejects.toThrow('PROMPT_VERSION_IMMUTABLE');
    expect(
      await db.prisma.promptVersion.findUniqueOrThrow({
        where: { id: versionId },
        select: { number: true, text: true, description: true },
      }),
    ).toEqual({ number: 1, text: 'Resolve {{repoName}}.', description: null });
  });

  test('Given a version, when it is deleted, then PostgreSQL refuses it', async () => {
    const { versionId } = await versionOf(developer, 'Deleted');

    await expect(db.prisma.promptVersion.delete({ where: { id: versionId } })).rejects.toThrow(
      'PROMPT_VERSION_IMMUTABLE',
    );
    expect(await db.prisma.promptVersion.count({ where: { id: versionId } })).toBe(1);
  });

  test('Given a prompt with a version, when the prompt is deleted, then its foreign key refuses it: a prompt is archived, never deleted', async () => {
    const { promptId } = await versionOf(developer, 'Kept');

    await expect(db.prisma.customPrompt.delete({ where: { id: promptId } })).rejects.toThrow();
    expect(await db.prisma.promptVersion.count({ where: { promptId } })).toBe(1);
  });

  test('Given an organization whose member has versions, when the organization is deleted, then its versions go with it', async () => {
    const organization = await createOrganization(db.prisma, { name: 'Gone' });
    const user = await createPerson(db.prisma, { email: 'gone@example.com', name: 'Gone' });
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
    const { versionId } = await versionOf(owner, 'With its organization');
    await db.prisma.activePromptVersion.create({
      data: {
        tenantId: owner.tenantId,
        memberId: owner.memberId,
        actorType: 'resolver',
        versionId,
      },
    });

    await deleteOrganization(db.prisma, organization.id);

    expect(await db.prisma.promptVersion.count({ where: { tenantId: organization.id } })).toBe(0);
    expect(
      await db.prisma.organization.count({ where: { id: DEVELOPMENT_SEED.organizationId } }),
    ).toBe(1);
  });
});

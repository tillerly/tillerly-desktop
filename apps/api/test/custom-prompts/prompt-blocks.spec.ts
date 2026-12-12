import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { UnknownPlaceholders } from '../../src/custom-prompts/custom-prompts.errors';
import { PrismaPromptBlockRepository } from '../../src/custom-prompts/prompt-blocks/prisma/prisma-prompt-block.repository';
import { PromptBlockMapper } from '../../src/custom-prompts/prompt-blocks/prompt-block.mapper';
import {
  BlockRestatesTheCore,
  BuiltinBlockReadOnly,
  PromptBlockNameTaken,
  PromptBlockNotFound,
} from '../../src/custom-prompts/prompt-blocks/prompt-blocks.errors';
import { PromptBlocksService } from '../../src/custom-prompts/prompt-blocks/prompt-blocks.service';
import type {
  PromptBlocksQuery,
  PromptBlockView,
} from '../../src/custom-prompts/prompt-blocks/prompt-blocks.types';
import {
  createPromptBlockBodySchema,
  promptBlocksQuerySchema,
  updatePromptBlockBodySchema,
} from '../../src/custom-prompts/prompt-blocks/prompt-blocks.validators';
import { CustomPromptRulesUtils } from '../../src/custom-prompts/utils/custom-prompt-rules.utils';
import { PromptBlockRulesUtils } from '../../src/custom-prompts/utils/prompt-block-rules.utils';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { PromptRendererUtils } from '../../src/runs/utils/prompt-renderer.utils';
import { DEVELOPMENT_SEED } from '../../src/tenancy/tenancy.constants';
import type { OwnerRef } from '../../src/tenancy/tenancy.interface';
import { addMember, migratedDatabase, type TestDatabase } from '../integration/database';

// A member's library of blocks on PostgreSQL: the built-in blocks the migration wrote, read in
// their order and never changed here, and the member's own, theirs alone, made, copied, changed and
// deleted; each refused for a placeholder none of its actors fills or a workflow tool its actors are
// given; one name by member, whoever writes it at once. Every case has a member of its own.
//
// The Resolver's library — the general and Resolver built-ins in order, then the member's by name,
// never a triage one nor a teammate's —, `q` on the name and the description whatever the case;
// created with actors once; `claim_ticket` refused on create and change; a change of the actors
// alone checked against the text; fields changed one by one; a name taken refused, another member's
// free; five creations of one name at once, one made; a built-in block read-only; a teammate's not
// found, unchanged; a built-in duplicated, the second refused until renamed; a copy of one's own
// independent; a deletion leaving a draft's copied text.

let db: TestDatabase;

const mapper = new PromptBlockMapper();

const service = () =>
  new PromptBlocksService(
    new PrismaPromptBlockRepository(db.prisma, mapper, new PrismaErrorsUtils(), db.transactions),
    mapper,
    new PromptBlockRulesUtils(new CustomPromptRulesUtils(new PromptRendererUtils())),
    db.transactions,
  );

// A member of the development organization of the case's own.
const aMember = async (name: string): Promise<OwnerRef> => ({
  tenantId: DEVELOPMENT_SEED.organizationId,
  memberId: await addMember(db.prisma, `${name}-${randomUUID().slice(0, 8)}`),
});

// What the route does first: the query and the bodies read by the contract's schemas.
const query = (given: object): PromptBlocksQuery => promptBlocksQuerySchema.parse(given);
const create = (owner: OwnerRef, body: object) =>
  service().create(owner, createPromptBlockBodySchema.parse(body));
const update = (owner: OwnerRef, id: string, body: object) =>
  service().update(owner, id, updatePromptBlockBodySchema.parse(body));

const idsOf = (blocks: readonly PromptBlockView[]) => blocks.map((block) => block.id);

// The seeded built-in blocks for an actor, in their order, as the migration wrote them.
const builtinIdsFor = async (actor: 'resolver' | 'triage') =>
  (
    await db.prisma.builtinPromptBlock.findMany({
      where: { actors: { has: actor } },
      orderBy: [{ position: 'asc' }, { id: 'asc' }],
      select: { id: true },
    })
  ).map((row) => row.id);

beforeAll(async () => {
  db = await migratedDatabase();
}, 60_000);

afterAll(() => db.close());

describe("A member's library of blocks on PostgreSQL", () => {
  test('Given the migration and a member’s blocks of two actors, when they read the Resolver’s library, then the general and Resolver built-ins come first in their order, then their own Resolver blocks by name — never a triage one, never a teammate’s', async () => {
    const owner = await aMember('ada');
    const teammate = await aMember('ben');
    const zeta = await create(owner, { name: 'Zeta', actors: ['resolver'], text: 'Z.' });
    const alpha = await create(owner, {
      name: 'Alpha',
      actors: ['resolver', 'triage'],
      text: 'A.',
    });
    await create(owner, { name: 'Triage only', actors: ['triage'], text: 'T.' });
    await create(teammate, { name: 'Theirs', actors: ['resolver'], text: 'Theirs.' });

    const library = await service().library(owner, query({ actor: 'resolver' }));

    const builtins = await builtinIdsFor('resolver');
    expect(builtins).toEqual([
      'role-and-objective',
      'workflow',
      'constraints',
      'output-format',
      'context-gathering',
      'human-escalation',
      'coding-standards',
      'implementation',
      'testing',
      'regression-tests',
      'pull-requests',
      'code-review',
    ]);
    expect(idsOf(library)).toEqual(builtins.concat([alpha.id, zeta.id]));
    expect(library.slice(0, builtins.length).every((block) => block.origin === 'builtin')).toBe(
      true,
    );
    expect(library.at(-1)).toStrictEqual({
      id: zeta.id,
      origin: 'custom',
      name: 'Zeta',
      description: null,
      actors: ['resolver'],
      text: 'Z.',
    });
  });

  test('Given no actor, when the library is read, then every built-in block and every block of the member’s is listed', async () => {
    const owner = await aMember('cyd');
    const mine = await create(owner, { name: 'Mine', actors: ['publisher'], text: 'M.' });

    const library = await service().library(owner, query({}));

    expect(library.filter((block) => block.origin === 'builtin')).toHaveLength(
      await db.prisma.builtinPromptBlock.count(),
    );
    expect(idsOf(library)).toContain(mine.id);
  });

  test('Given `q`, when the library is read, then it keeps the blocks whose name or description holds it, whatever the case', async () => {
    const owner = await aMember('dee');
    const byName = await create(owner, { name: 'Flaky TESTS', actors: ['resolver'], text: 'x' });
    const byDescription = await create(owner, {
      name: 'Retries',
      description: 'When tests are flaky',
      actors: ['resolver'],
      text: 'x',
    });
    await create(owner, { name: 'Other', actors: ['resolver'], text: 'flaky only in the text' });

    const library = await service().library(owner, query({ actor: 'resolver', q: 'flaky' }));

    expect(idsOf(library)).toEqual([byName.id, byDescription.id]);
    expect(
      idsOf(await service().library(owner, query({ actor: 'resolver', q: 'regression' }))),
    ).toEqual(['regression-tests']);
  });
});

describe('Custom blocks on PostgreSQL', () => {
  test('Given a member, when they create a block with actors named twice and no description, then it is theirs, each actor once, its description null', async () => {
    const owner = await aMember('eve');

    const block = await create(owner, {
      name: '  Careful  ',
      actors: ['resolver', 'triage', 'resolver'],
      text: 'Read {{harnessRulesFiles}} first.\n',
    });

    expect(block).toStrictEqual({
      id: block.id,
      origin: 'custom',
      name: 'Careful',
      description: null,
      actors: ['resolver', 'triage'],
      text: 'Read {{harnessRulesFiles}} first.\n',
    });
    expect(
      await db.prisma.promptBlock.findUniqueOrThrow({
        where: { id: block.id },
        select: { tenantId: true, memberId: true },
      }),
    ).toEqual(owner);
  });

  test('Given a block naming claim_ticket, when it is created or a block is changed to name it, then it is refused BlockRestatesTheCore and nothing is written', async () => {
    const owner = await aMember('fay');
    const block = await create(owner, { name: 'Clean', actors: ['resolver'], text: 'Clean.' });

    await expect(
      create(owner, { name: 'Core', actors: ['resolver'], text: 'Call claim_ticket first.' }),
    ).rejects.toBeInstanceOf(BlockRestatesTheCore);
    await expect(update(owner, block.id, { text: 'Then `claim_ticket`.' })).rejects.toBeInstanceOf(
      BlockRestatesTheCore,
    );

    expect(await db.prisma.promptBlock.count({ where: { memberId: owner.memberId } })).toBe(1);
    expect((await service().library(owner, query({ q: 'Clean' })))[0]?.text).toBe('Clean.');
  });

  test('Given a Resolver block naming {{ciConfigFiles}}, when its actors alone change to the planner, then the change is checked against its text and refused UnknownPlaceholders', async () => {
    const owner = await aMember('gus');
    const block = await create(owner, {
      name: 'CI',
      actors: ['resolver'],
      text: 'Read {{ciConfigFiles}}.',
    });

    const refused = update(owner, block.id, { actors: ['planner'] });

    await expect(refused).rejects.toBeInstanceOf(UnknownPlaceholders);
    await expect(refused).rejects.toMatchObject({ placeholders: ['ciConfigFiles'] });
    expect(
      (await db.prisma.promptBlock.findUniqueOrThrow({ where: { id: block.id } })).actors,
    ).toEqual(['resolver']);
  });

  test('Given a block, when its fields change one by one and its description is cleared, then each change keeps the others', async () => {
    const owner = await aMember('hal');
    const block = await create(owner, {
      name: 'Tests',
      description: 'How to test',
      actors: ['resolver'],
      text: 'Test.',
    });

    await update(owner, block.id, { name: 'Testing' });
    await update(owner, block.id, { text: 'Test it all.' });
    const changed = await update(owner, block.id, { description: null, actors: ['triage'] });

    expect(changed).toStrictEqual({
      id: block.id,
      origin: 'custom',
      name: 'Testing',
      description: null,
      actors: ['triage'],
      text: 'Test it all.',
    });
  });

  test('Given two blocks of a member, when one is renamed as the other, or a block is created with its name, then it is refused PromptBlockNameTaken; another member may use the name', async () => {
    const owner = await aMember('ida');
    const other = await aMember('jon');
    await create(owner, { name: 'Testing', actors: ['resolver'], text: 'A.' });
    const second = await create(owner, { name: 'Second', actors: ['resolver'], text: 'B.' });

    await expect(update(owner, second.id, { name: 'Testing' })).rejects.toBeInstanceOf(
      PromptBlockNameTaken,
    );
    await expect(
      create(owner, { name: 'Testing', actors: ['triage'], text: 'C.' }),
    ).rejects.toBeInstanceOf(PromptBlockNameTaken);
    await expect(
      create(other, { name: 'Testing', actors: ['resolver'], text: 'D.' }),
    ).resolves.toMatchObject({ name: 'Testing' });
  });

  test('Given five creations of the same name by a member at once, when they settle, then one block is made and the other four are refused PromptBlockNameTaken', async () => {
    const owner = await aMember('kim');

    const settled = await Promise.allSettled(
      Array.from({ length: 5 }, (_unused, index) =>
        create(owner, { name: 'Racing', actors: ['resolver'], text: `Text ${index}.` }),
      ),
    );

    expect(settled.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    const refused = settled.flatMap((result) =>
      result.status === 'rejected' ? [result.reason] : [],
    );
    expect(refused).toHaveLength(4);
    refused.forEach((reason) => expect(reason).toBeInstanceOf(PromptBlockNameTaken));
    expect(await db.prisma.promptBlock.count({ where: { memberId: owner.memberId } })).toBe(1);
  });

  test('Given a built-in block, when a member changes or deletes it through their routes, then it is refused BuiltinBlockReadOnly and the block is as it was', async () => {
    const owner = await aMember('lea');
    const before = await db.prisma.builtinPromptBlock.findUniqueOrThrow({
      where: { id: 'testing' },
    });

    await expect(update(owner, 'testing', { text: 'Mine now.' })).rejects.toBeInstanceOf(
      BuiltinBlockReadOnly,
    );
    await expect(service().delete(owner, 'testing')).rejects.toBeInstanceOf(BuiltinBlockReadOnly);

    expect(
      await db.prisma.builtinPromptBlock.findUniqueOrThrow({ where: { id: 'testing' } }),
    ).toEqual(before);
  });

  test('Given a teammate’s block, when a member changes, deletes or duplicates it, then it is not found and stays the teammate’s, unchanged', async () => {
    const owner = await aMember('max');
    const teammate = await aMember('nia');
    const theirs = await create(teammate, { name: 'Theirs', actors: ['resolver'], text: 'T.' });

    await expect(update(owner, theirs.id, { name: 'Mine' })).rejects.toBeInstanceOf(
      PromptBlockNotFound,
    );
    await expect(service().delete(owner, theirs.id)).rejects.toBeInstanceOf(PromptBlockNotFound);
    await expect(service().duplicate(owner, theirs.id, 'custom')).rejects.toBeInstanceOf(
      PromptBlockNotFound,
    );

    expect(await service().library(teammate, query({ q: 'Theirs' }))).toStrictEqual([theirs]);
    expect(await db.prisma.promptBlock.count({ where: { memberId: owner.memberId } })).toBe(0);
  });

  test('Given the built-in Testing block, when a member duplicates it, then a custom copy of its text is theirs, named "Testing (copy)"; a second duplicate is refused for the name until the first is renamed', async () => {
    const owner = await aMember('oli');
    const builtin = await db.prisma.builtinPromptBlock.findUniqueOrThrow({
      where: { id: 'testing' },
    });

    const copy = await service().duplicate(owner, 'testing', 'builtin');

    expect(copy).toStrictEqual({
      id: copy.id,
      origin: 'custom',
      name: 'Testing (copy)',
      description: builtin.description,
      actors: ['resolver'],
      text: builtin.text,
    });
    await expect(service().duplicate(owner, 'testing', 'builtin')).rejects.toBeInstanceOf(
      PromptBlockNameTaken,
    );
    await update(owner, copy.id, { name: 'My testing' });
    await expect(service().duplicate(owner, 'testing', 'builtin')).resolves.toMatchObject({
      name: 'Testing (copy)',
    });
  });

  test('Given a block of the member’s, when they duplicate it, then the copy is a block of its own: changing it leaves the source as it was', async () => {
    const owner = await aMember('pam');
    const source = await create(owner, { name: 'Source', actors: ['planner'], text: 'S.' });

    const copy = await service().duplicate(owner, source.id, 'custom');
    await update(owner, copy.id, { text: 'Changed.' });

    expect(copy.name).toBe('Source (copy)');
    expect((await service().library(owner, query({ q: 'Source' }))).map((b) => b.text)).toEqual([
      'S.',
      'Changed.',
    ]);
  });

  test('Given a duplicate of an id no block of the origin has, when it is asked for, then it is not found', async () => {
    const owner = await aMember('quin');

    await expect(service().duplicate(owner, 'no-such-block', 'builtin')).rejects.toBeInstanceOf(
      PromptBlockNotFound,
    );
    await expect(service().duplicate(owner, 'testing', 'custom')).rejects.toBeInstanceOf(
      PromptBlockNotFound,
    );
  });

  test('Given a block of the member’s whose text a prompt’s draft holds, when the block is deleted, then it is gone from the library, the draft keeps the text, and a second deletion is not found', async () => {
    const owner = await aMember('rae');
    const block = await create(owner, { name: 'Gone', actors: ['resolver'], text: 'Kept text.' });
    const prompt = await db.prisma.customPrompt.create({
      data: {
        tenantId: owner.tenantId,
        memberId: owner.memberId,
        actorType: 'resolver',
        name: 'Uses a block',
        draft: {
          create: {
            tenantId: owner.tenantId,
            text: 'Intro.\n\nKept text.',
          },
        },
      },
      select: { id: true },
    });

    await service().delete(owner, block.id);

    expect(idsOf(await service().library(owner, query({ q: 'Gone' })))).toEqual([]);
    expect(
      (await db.prisma.promptDraft.findUniqueOrThrow({ where: { promptId: prompt.id } })).text,
    ).toBe('Intro.\n\nKept text.');
    await expect(service().delete(owner, block.id)).rejects.toBeInstanceOf(PromptBlockNotFound);
  });
});

describe('The rules prompt_blocks holds on PostgreSQL', () => {
  const rowOf = (owner: OwnerRef, actors: ('resolver' | 'triage')[], text: string) => ({
    tenantId: owner.tenantId,
    memberId: owner.memberId,
    name: `Raw ${randomUUID().slice(0, 8)}`,
    actors,
    text,
  });

  test('Given a row written with no actor, when it is inserted, then PostgreSQL refuses it (prompt_blocks_some_actors)', async () => {
    const owner = await aMember('sam');

    await expect(db.prisma.promptBlock.create({ data: rowOf(owner, [], 'x') })).rejects.toThrow(
      /prompt_blocks_some_actors/,
    );
  });

  test('Given a row of 100,001 characters, when it is inserted, then PostgreSQL refuses it (prompt_blocks_text_length); 100,000 pass', async () => {
    const owner = await aMember('tia');

    await expect(
      db.prisma.promptBlock.create({ data: rowOf(owner, ['resolver'], 'x'.repeat(100_001)) }),
    ).rejects.toThrow(/prompt_blocks_text_length/);
    await expect(
      db.prisma.promptBlock.create({ data: rowOf(owner, ['resolver'], 'x'.repeat(100_000)) }),
    ).resolves.toBeDefined();
  });
});

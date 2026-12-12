import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { actorTypeSchema } from '../../src/actors/actors.validators';
import { PrismaBuiltinPromptBlockRepository } from '../../src/custom-prompts/prompt-blocks/prisma/prisma-builtin-prompt-block.repository';
import { PromptBlockMapper } from '../../src/custom-prompts/prompt-blocks/prompt-block.mapper';
import {
  blockDescriptionSchema,
  blockNameSchema,
  blockTextSchema,
} from '../../src/custom-prompts/prompt-blocks/prompt-blocks.validators';
import { builtinBlockIdSchema } from '../../src/custom-prompts/prompt-blocks/platform-prompt-blocks.validators';
import { CustomPromptRulesUtils } from '../../src/custom-prompts/utils/custom-prompt-rules.utils';
import { PromptBlockRulesUtils } from '../../src/custom-prompts/utils/prompt-block-rules.utils';
import { PrismaErrorsUtils } from '../../src/prisma/utils/prisma-errors.utils';
import { PromptRendererUtils } from '../../src/runs/utils/prompt-renderer.utils';
import { migratedDatabase, type TestDatabase } from '../integration/database';

// The first built-in blocks, as the migration writes them on PostgreSQL: each row
// reads as the contract reads a block, is for actors that exist, names only placeholders its actors'
// sessions fill and no workflow tool of theirs; General ones are for every actor, then each actor's in
// the order of the prompts' library, the contract's (`actorTypeSchema`), not the dashboard's. And the
// database refuses a built-in block that breaks its rules. That a start of the API writes none of them
// back is platform-prompt-blocks.spec.ts's, on the service started whole.
//
// The 25 rows read by the contract, unique names and positions, passing the rules, General for
// every actor then each actor's in order; the database's three checks.

let db: TestDatabase;

const rules = new PromptBlockRulesUtils(new CustomPromptRulesUtils(new PromptRendererUtils()));

const repository = () =>
  new PrismaBuiltinPromptBlockRepository(
    db.prisma,
    new PromptBlockMapper(),
    new PrismaErrorsUtils(),
    db.transactions,
  );

beforeAll(async () => {
  db = await migratedDatabase();
}, 60_000);

afterAll(() => db.close());

describe('The built-in blocks the migration wrote, on PostgreSQL', () => {
  test('Given the migration, when its blocks are read, then there are 25, each read by the contract, with an id, a name and a position of its own', async () => {
    const blocks = await repository().list();

    expect(blocks).toHaveLength(25);
    blocks.forEach((block) => {
      expect(builtinBlockIdSchema.safeParse(block.id).success, block.id).toBe(true);
      expect(blockNameSchema.safeParse(block.name).success, block.id).toBe(true);
      expect(blockDescriptionSchema.safeParse(block.description).success, block.id).toBe(true);
      expect(blockTextSchema.safeParse(block.text).success, block.id).toBe(true);
    });
    expect(new Set(blocks.map((block) => block.name)).size).toBe(25);
    expect(new Set(blocks.map((block) => block.position)).size).toBe(25);
  });

  test('Given each block, when the rules of a block read it, then nothing refuses it: its placeholders are its actors’, and it names no workflow tool of theirs', async () => {
    const blocks = await repository().list();

    blocks.forEach((block) => {
      expect(rules.refusalOf(block), block.id).toBeNull();
    });
  });

  test('Given the blocks in their order, when their actors are read, then the six General ones are for every actor, then each actor’s come in the order of the actors', async () => {
    const blocks = await repository().list();

    const general = blocks.slice(0, 6);
    expect(general.map((block) => block.id)).toEqual([
      'role-and-objective',
      'workflow',
      'constraints',
      'output-format',
      'context-gathering',
      'human-escalation',
    ]);
    general.forEach((block) => expect(block.actors).toEqual(actorTypeSchema.options));
    const owners = blocks.slice(6).map((block) => block.actors);
    owners.forEach((actors) => expect(actors).toHaveLength(1));
    expect(Array.from(new Set(owners.map((actors) => actors[0])))).toEqual(actorTypeSchema.options);
  });

  test('Given rows that break the rules of built-in blocks, when they are inserted, then PostgreSQL refuses each by its constraint', async () => {
    const row = (id: string, actors: ('triage' | 'resolver')[], text: string) => ({
      id,
      name: `Raw ${id}`,
      description: 'Raw.',
      actors,
      text,
      position: 99,
    });

    await expect(
      db.prisma.builtinPromptBlock.create({ data: row('no-actor', [], 'x') }),
    ).rejects.toThrow(/builtin_prompt_blocks_some_actors/);
    await expect(
      db.prisma.builtinPromptBlock.create({
        data: row('too-long', ['triage'], 'x'.repeat(100_001)),
      }),
    ).rejects.toThrow(/builtin_prompt_blocks_text_length/);
    await expect(
      db.prisma.builtinPromptBlock.create({ data: row('Not_An_Id', ['triage'], 'x') }),
    ).rejects.toThrow(/builtin_prompt_blocks_id_format/);
    expect(await db.prisma.builtinPromptBlock.count()).toBe(25);
  });
});

import { cp, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { loadApiPaths } from '../../src/config/api-paths';
import { PrismaPromptRevisionRepository } from '../../src/custom-prompts/prisma/prisma-prompt-revision.repository';
import { PromptRevisionMapper } from '../../src/custom-prompts/prompt-revision.mapper';
import { PromptRevisionsService } from '../../src/custom-prompts/prompt-revisions.service';
import { DefaultPromptsUtils } from '../../src/custom-prompts/utils/default-prompts.utils';
import { EffectivePromptUtils } from '../../src/custom-prompts/utils/effective-prompt.utils';
import { migratedDatabase, type TestDatabase } from '../integration/database';

// The revisions of the Default prompts on PostgreSQL: what a start records of the files as they are,
// a second start nothing, an edited part one more row, every earlier text still readable by its
// hash — and the database refuses a text under another's hash.
//
// Over a copy of `apps/api/prompts`: a start records eight rows, every actor's two parts, a text
// read back by its hash; a second start adds none and changes nothing; two starts at once both
// succeed, eight rows; the resolver's instructions edited, one row added and the earlier text still
// read by its hash; a hash never recorded reads nothing; a row whose hash is not its text's refused
// by `prompt_revisions_hash_of_text`.

let db: TestDatabase;
// A copy of apps/api/prompts, so that a test may edit a part as a release would.
let promptsDir: string;

const defaultsOver = (dir: string) =>
  new DefaultPromptsUtils(
    { promptsDir: dir, providersDir: loadApiPaths().providersDir },
    new EffectivePromptUtils(),
  );

const repository = () => new PrismaPromptRevisionRepository(db.prisma, new PromptRevisionMapper());

const revisionsOver = (dir: string) => new PromptRevisionsService(repository(), defaultsOver(dir));

beforeAll(async () => {
  db = await migratedDatabase();
}, 60_000);

afterAll(() => db.close());

beforeEach(async () => {
  promptsDir = await mkdtemp(join(tmpdir(), 'atw-prompts-'));
  await cp(loadApiPaths().promptsDir, promptsDir, { recursive: true });
  await db.prisma.promptRevision.deleteMany();
});

afterEach(() => rm(promptsDir, { recursive: true, force: true }));

describe('PromptRevisionsService.recordDefaults on PostgreSQL', () => {
  test('Given the files of the code, when the API starts, then every part of every actor is recorded by its hash: eight rows', async () => {
    const recorded = await revisionsOver(promptsDir).recordDefaults();

    const rows = await db.prisma.promptRevision.findMany({ orderBy: { hash: 'asc' } });
    expect(recorded).toBe(8);
    expect(rows).toHaveLength(8);
    expect(
      rows.map(({ actorType, part }) => `${actorType}/${part}`).sort((a, b) => a.localeCompare(b)),
    ).toEqual([
      'planner/core',
      'planner/instructions',
      'publisher/core',
      'publisher/instructions',
      'resolver/core',
      'resolver/instructions',
      'triage/core',
      'triage/instructions',
    ]);
    const defaults = defaultsOver(promptsDir);
    expect(await repository().textOf(defaults.revisionOf(defaults.coreOf('resolver')))).toBe(
      defaults.coreOf('resolver'),
    );
  });

  test('Given a start already recorded, when the API starts again, then it adds none and keeps when each was first seen', async () => {
    await revisionsOver(promptsDir).recordDefaults();
    const before = await db.prisma.promptRevision.findMany({ orderBy: { hash: 'asc' } });

    const recorded = await revisionsOver(promptsDir).recordDefaults();

    expect(recorded).toBe(0);
    expect(await db.prisma.promptRevision.findMany({ orderBy: { hash: 'asc' } })).toEqual(before);
  });

  test('Given two starts at once, when both record, then neither fails and eight rows are there', async () => {
    const results = await Promise.allSettled([
      revisionsOver(promptsDir).recordDefaults(),
      revisionsOver(promptsDir).recordDefaults(),
    ]);

    expect(results.map((result) => result.status)).toEqual(['fulfilled', 'fulfilled']);
    expect(await db.prisma.promptRevision.count()).toBe(8);
  });

  test("Given the resolver's instructions edited by a release, when the API starts, then one row is added and the earlier text is still read by its hash", async () => {
    const defaults = defaultsOver(promptsDir);
    await revisionsOver(promptsDir).recordDefaults();
    const earlier = defaults.instructionsOf('resolver');
    await writeFile(
      join(promptsDir, 'resolver', 'instructions.md'),
      `${earlier}\nCheck the edge cases twice.\n`,
    );

    const recorded = await revisionsOver(promptsDir).recordDefaults();

    expect(recorded).toBe(1);
    expect(await db.prisma.promptRevision.count()).toBe(9);
    expect(await repository().textOf(defaults.revisionOf(earlier))).toBe(earlier);
    expect(
      await repository().textOf(defaults.revisionOf(defaults.instructionsOf('resolver'))),
    ).toBe(`${earlier}\nCheck the edge cases twice.\n`);
  });

  test('Given a hash never recorded, when its text is read, then there is none', async () => {
    expect(await repository().textOf('0'.repeat(64))).toBeNull();
  });

  test('Given a write that skips the service, when its hash is not its text’s, then the database refuses it', async () => {
    await expect(
      db.prisma.promptRevision.create({
        data: { hash: '0'.repeat(64), actorType: 'triage', part: 'core', text: 'Triage.' },
      }),
    ).rejects.toThrow('violates check constraint "prompt_revisions_hash_of_text"');
  });
});

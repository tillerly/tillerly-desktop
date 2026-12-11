import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { z } from 'zod';
import { BootstrapService } from '../../src/bootstrap/bootstrap.service';
import { TEST_PLATFORM_TOKEN } from '../common/test-config';
import { startIsolationApp, type IsolationApp } from '../isolation/isolation-app';
import { arrangeTenants, Caller, type Tenants } from '../isolation/tenants';

// The built-in blocks through the platform API (D114, D116), on the service started whole over a
// migrated PostgreSQL database: a super admin — with the platform's token from the server — lists them
// in their order, creates one, changes and reorders it, and deletes it, each checked as a member's
// block is; a member is refused every route and changes nothing; a member reads the change in their
// library at once, and a start of the API leaves the rows as the super admin left them.

let app: IsolationApp;
let tenants: Tenants;

const blockSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  actors: z.array(z.string()),
  text: z.string(),
  position: z.number(),
  updatedAt: z.string(),
});
const blocksSchema = z.array(blockSchema);
const refusalSchema = z.object({ code: z.string() });
const libraryIdsSchema = z.array(z.object({ id: z.string(), text: z.string() }));

// The platform's token, from the server itself (D114).
const platform = (): Caller => new Caller(app, { bearer: TEST_PLATFORM_TOKEN });

const unique = (prefix: string): string => `${prefix}-${randomUUID().slice(0, 8)}`;

const listed = async () =>
  blocksSchema.parse(
    (await platform().ok('GET /api/platform/prompt-blocks', '/api/platform/prompt-blocks')).body,
  );

const created = async (id: string, position?: number) =>
  blockSchema.parse(
    (
      await platform().ok('POST /api/platform/prompt-blocks', '/api/platform/prompt-blocks', {
        id,
        name: `Block ${id}`,
        description: 'A block of the platform spec.',
        actors: ['resolver'],
        text: 'Check the build.',
        position,
      })
    ).body,
  );

const builtinRows = () =>
  app.db.prisma.builtinPromptBlock.findMany({ orderBy: [{ position: 'asc' }, { id: 'asc' }] });

beforeAll(async () => {
  app = await startIsolationApp();
  tenants = await arrangeTenants(app);
}, 60_000);

afterAll(() => app.close());

describe('/api/platform/prompt-blocks: the built-in blocks, a super admin’s', () => {
  test('Given the migration, when the super admin lists the built-in blocks, then every one is answered in its order, its position and when it changed with it', async () => {
    const blocks = await listed();

    expect(blocks.map((block) => block.id)).toEqual((await builtinRows()).map((row) => row.id));
    expect(blocks[0]).toMatchObject({ id: 'role-and-objective', position: 1 });
    expect(blocks.map((block) => block.position)).toEqual(
      blocks.map((block) => block.position).toSorted((a, b) => a - b),
    );
  });

  test('Given a new block with no position, when the super admin creates it, then it is last in the library, and a member’s Resolver library lists it at once', async () => {
    const id = unique('last');
    const last = (await listed()).at(-1);

    const block = await created(id);

    expect(block).toMatchObject({
      id,
      name: `Block ${id}`,
      actors: ['resolver'],
      position: (last?.position ?? 0) + 1,
    });
    const library = libraryIdsSchema.parse(
      (
        await tenants.developer.caller.ok(
          'GET /api/tenants/:tenantId/prompt-blocks',
          '/api/tenants/:tenantId/prompt-blocks?actor=resolver',
        )
      ).body,
    );
    expect(library.map((each) => each.id)).toContain(id);
  });

  test('Given a block, when the super admin changes its text and moves it first, then the library answers it first with its text; its id never changes', async () => {
    const id = unique('moved');
    await created(id);

    const changed = blockSchema.parse(
      (
        await platform().ok(
          'PATCH /api/platform/prompt-blocks/:id',
          `/api/platform/prompt-blocks/${id}`,
          {
            text: 'Check the build twice.',
            position: 0,
          },
        )
      ).body,
    );

    expect(changed).toMatchObject({ id, text: 'Check the build twice.', position: 0 });
    expect((await listed())[0]?.id).toBe(id);
  });

  test('Given a block, when the super admin deletes it, then it is gone; deleted again, or changed, it is not found', async () => {
    const id = unique('gone');
    await created(id);

    const deleted = await platform().call(
      'DELETE /api/platform/prompt-blocks/:id',
      `/api/platform/prompt-blocks/${id}`,
    );
    const again = await platform().call(
      'DELETE /api/platform/prompt-blocks/:id',
      `/api/platform/prompt-blocks/${id}`,
    );
    const changed = await platform().call(
      'PATCH /api/platform/prompt-blocks/:id',
      `/api/platform/prompt-blocks/${id}`,
      { name: 'Back' },
    );

    expect(deleted.status).toBe(204);
    expect([again.status, refusalSchema.parse(again.body).code]).toEqual([
      404,
      'BUILTIN_BLOCK_NOT_FOUND',
    ]);
    expect([changed.status, refusalSchema.parse(changed.body).code]).toEqual([
      404,
      'BUILTIN_BLOCK_NOT_FOUND',
    ]);
    expect((await listed()).map((block) => block.id)).not.toContain(id);
  });

  test('Given an id or a name a built-in block has, when the super admin creates another with it, then it is refused BUILTIN_BLOCK_ID_TAKEN or BUILTIN_BLOCK_NAME_TAKEN', async () => {
    const id = unique('taken');
    await created(id);

    const sameId = await platform().call(
      'POST /api/platform/prompt-blocks',
      '/api/platform/prompt-blocks',
      {
        id,
        name: unique('Other'),
        description: 'Another.',
        actors: ['triage'],
        text: 'Other.',
      },
    );
    const sameName = await platform().call(
      'POST /api/platform/prompt-blocks',
      '/api/platform/prompt-blocks',
      {
        id: unique('other'),
        name: `Block ${id}`,
        description: 'Another.',
        actors: ['triage'],
        text: 'Other.',
      },
    );

    expect([sameId.status, refusalSchema.parse(sameId.body).code]).toEqual([
      409,
      'BUILTIN_BLOCK_ID_TAKEN',
    ]);
    expect([sameName.status, refusalSchema.parse(sameName.body).code]).toEqual([
      409,
      'BUILTIN_BLOCK_NAME_TAKEN',
    ]);
  });

  test('Given a block naming claim_ticket, or an id that is no lowercase words, when the super admin creates it, then it is refused BLOCK_RESTATES_THE_CORE or REQUEST_REJECTED and nothing is written', async () => {
    const before = await builtinRows();

    const core = await platform().call(
      'POST /api/platform/prompt-blocks',
      '/api/platform/prompt-blocks',
      {
        id: unique('core'),
        name: unique('Core'),
        description: 'Restates the core.',
        actors: ['resolver'],
        text: 'Call claim_ticket first.',
      },
    );
    const badId = await platform().call(
      'POST /api/platform/prompt-blocks',
      '/api/platform/prompt-blocks',
      {
        id: 'Not An Id',
        name: unique('Bad id'),
        description: 'Bad id.',
        actors: ['resolver'],
        text: 'Fine.',
      },
    );
    const changedToCore = await platform().call(
      'PATCH /api/platform/prompt-blocks/:id',
      '/api/platform/prompt-blocks/testing',
      { actors: ['triage', 'resolver'], text: 'Then report_created_ticket.' },
    );

    expect([core.status, refusalSchema.parse(core.body).code]).toEqual([
      400,
      'BLOCK_RESTATES_THE_CORE',
    ]);
    expect([badId.status, refusalSchema.parse(badId.body).code]).toEqual([400, 'REQUEST_REJECTED']);
    expect(refusalSchema.parse(changedToCore.body).code).toBe('BLOCK_RESTATES_THE_CORE');
    expect(await builtinRows()).toEqual(before);
  });

  test('Given a member signed in, when they call each route of the built-in blocks through the dashboard, then each is refused NOT_A_SUPER_ADMIN and nothing changes', async () => {
    const id = unique('kept');
    await created(id);
    const before = await builtinRows();
    const member = tenants.developer.caller.throughProxy();

    const answers = await Promise.all([
      member.call('GET /api/platform/prompt-blocks', '/api/platform/prompt-blocks'),
      member.call('POST /api/platform/prompt-blocks', '/api/platform/prompt-blocks', {
        id: unique('mine'),
        name: unique('Mine'),
        description: 'Mine.',
        actors: ['resolver'],
        text: 'Mine.',
      }),
      member.call('PATCH /api/platform/prompt-blocks/:id', `/api/platform/prompt-blocks/${id}`, {
        text: 'Mine now.',
      }),
      member.call('DELETE /api/platform/prompt-blocks/:id', `/api/platform/prompt-blocks/${id}`),
    ]);

    answers.forEach((answer) => {
      expect([answer.status, refusalSchema.parse(answer.body).code]).toEqual([
        403,
        'NOT_A_SUPER_ADMIN',
      ]);
    });
    expect(await builtinRows()).toEqual(before);
  });

  test('Given built-in blocks the super admin changed and deleted, when the API starts again, then it writes none of them back: the rows stay as they were left', async () => {
    const id = unique('restart');
    await created(id);
    await platform().ok(
      'PATCH /api/platform/prompt-blocks/:id',
      '/api/platform/prompt-blocks/testing',
      {
        text: 'Run the tests the super admin chose.',
      },
    );
    await platform().ok(
      'DELETE /api/platform/prompt-blocks/:id',
      '/api/platform/prompt-blocks/severity',
    );
    const before = await builtinRows();

    await app.get(BootstrapService).onApplicationBootstrap();

    const after = await builtinRows();
    expect(after).toEqual(before);
    expect(after.find((row) => row.id === 'testing')?.text).toBe(
      'Run the tests the super admin chose.',
    );
    expect(after.map((row) => row.id)).not.toContain('severity');
  });
});

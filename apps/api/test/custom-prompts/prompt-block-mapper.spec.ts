import { describe, expect, test } from 'vitest';
import { PromptBlockMapper } from '../../src/custom-prompts/prompt-blocks/prompt-block.mapper';

// `PromptBlockMapper`, every field: each view of a custom and of a built-in block; a change merged
// keeping the rest, a description cleared or kept; a copy, all its source's but its name; a
// built-in body with no position (last in the library); the library's `where`, with the actor's
// condition only when one is asked — Prisma refuses it empty —; and a block's row with every column
// named.

const mapper = new PromptBlockMapper();

const FIELDS = {
  name: 'Testing',
  description: 'How to test.',
  actors: ['resolver' as const],
  text: 'Test it.',
};

describe('PromptBlockMapper', () => {
  test('Given a custom block’s row and a built-in one’s, when the library lists them, then each answers its origin and every field', () => {
    expect(
      mapper.toCustomView({
        id: 'cm1',
        name: 'Mine',
        description: null,
        actors: ['triage', 'resolver'],
        text: 'Mine.',
      }),
    ).toStrictEqual({
      id: 'cm1',
      origin: 'custom',
      name: 'Mine',
      description: null,
      actors: ['triage', 'resolver'],
      text: 'Mine.',
    });
    expect(
      mapper.toBuiltinLibraryView({
        id: 'testing',
        name: 'Testing',
        description: 'How to test.',
        actors: ['resolver'],
        text: 'Test it.',
      }),
    ).toStrictEqual({
      id: 'testing',
      origin: 'builtin',
      name: 'Testing',
      description: 'How to test.',
      actors: ['resolver'],
      text: 'Test it.',
    });
  });

  test('Given a built-in block’s row, when the super admin reads it, then its position and when it changed, in ISO, are answered', () => {
    expect(
      mapper.toBuiltinView({
        id: 'testing',
        name: 'Testing',
        description: 'How to test.',
        actors: ['resolver'],
        text: 'Test it.',
        position: 13,
        updatedAt: new Date('2026-11-26T09:00:00.000Z'),
      }),
    ).toStrictEqual({
      id: 'testing',
      name: 'Testing',
      description: 'How to test.',
      actors: ['resolver'],
      text: 'Test it.',
      position: 13,
      updatedAt: '2026-11-26T09:00:00.000Z',
    });
  });

  test('Given a body with no description, when a block is created from it, then its description is null', () => {
    expect(
      mapper.fromCreateBody({ name: 'Testing', actors: ['resolver'], text: 'Test it.' }),
    ).toStrictEqual({ name: 'Testing', description: null, actors: ['resolver'], text: 'Test it.' });
  });

  test('Given a change of the actors alone, when it is merged, then every other field is the current one', () => {
    expect(mapper.merged(FIELDS, { actors: ['triage'] })).toStrictEqual({
      name: 'Testing',
      description: 'How to test.',
      actors: ['triage'],
      text: 'Test it.',
    });
  });

  test('Given a change clearing the description, when it is merged, then the description is null; absent, it is kept', () => {
    expect(mapper.merged(FIELDS, { description: null }).description).toBeNull();
    expect(mapper.merged(FIELDS, { name: 'Tests' }).description).toBe('How to test.');
  });

  test('Given a copy, when it is made, then every field is its source’s but its name', () => {
    expect(mapper.toCopy(FIELDS, 'Testing (copy)')).toStrictEqual({
      name: 'Testing (copy)',
      description: 'How to test.',
      actors: ['resolver'],
      text: 'Test it.',
    });
  });

  test('Given a built-in block’s body with no position, when it is read, then its position is null: last in the library', () => {
    expect(
      mapper.fromBuiltinBody({
        id: 'testing',
        name: 'Testing',
        description: 'How to test.',
        actors: ['resolver'],
        text: 'Test it.',
      }),
    ).toStrictEqual({
      id: 'testing',
      name: 'Testing',
      description: 'How to test.',
      actors: ['resolver'],
      text: 'Test it.',
      position: null,
    });
  });

  test('Given a change of a built-in block’s position alone, when it is merged, then every other field is the current one', () => {
    expect(
      mapper.mergedBuiltin(
        {
          name: 'Testing',
          description: 'How to test.',
          actors: ['resolver'],
          text: 'Test it.',
          position: 13,
        },
        { position: 3 },
      ),
    ).toStrictEqual({
      name: 'Testing',
      description: 'How to test.',
      actors: ['resolver'],
      text: 'Test it.',
      position: 3,
    });
  });

  test('Given a query, when the library’s filter is written, then it names the actor, and the search in the name or the description, whatever the case', () => {
    expect(mapper.toLibraryWhere({ actor: 'resolver', q: 'test' })).toStrictEqual({
      AND: [
        { actors: { has: 'resolver' } },
        {
          OR: [
            { name: { contains: 'test', mode: 'insensitive' } },
            { description: { contains: 'test', mode: 'insensitive' } },
          ],
        },
      ],
    });
  });

  test('Given no actor, when the library’s filter is written, then it names no actor’s condition, which Prisma would refuse empty', () => {
    expect(mapper.toLibraryWhere({ q: '' })).toStrictEqual({
      AND: [
        {},
        {
          OR: [
            { name: { contains: '', mode: 'insensitive' } },
            { description: { contains: '', mode: 'insensitive' } },
          ],
        },
      ],
    });
  });

  test('Given a member and a block’s fields, when its row is written, then every column is named', () => {
    expect(mapper.toCreateData({ tenantId: 'org', memberId: 'member' }, FIELDS)).toStrictEqual({
      tenantId: 'org',
      memberId: 'member',
      name: 'Testing',
      description: 'How to test.',
      actors: ['resolver'],
      text: 'Test it.',
    });
  });
});

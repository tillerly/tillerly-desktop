import { Injectable } from '@nestjs/common';
import type { ActorType } from '../../actors/actors.types';
import type { Prisma } from '../../generated/prisma/client';
import type { OwnerRef } from '../../tenancy/tenancy.interface';
import type {
  BuiltinBlockFields,
  NewBuiltinBlock,
  PromptBlockFields,
} from './prompt-blocks.interface';
import type {
  CreatePromptBlockBody,
  PromptBlocksQuery,
  UpdatePromptBlockBody,
  PromptBlockView,
} from './prompt-blocks.types';
import type {
  CreateBuiltinBlockBody,
  UpdateBuiltinBlockBody,
  BuiltinPromptBlockView,
} from './platform-prompt-blocks.types';
import { blockActorsColumnSchema } from './prompt-blocks.validators';
import type {
  BuiltinBlockFieldsRow,
  BuiltinBlockLibraryRow,
  BuiltinBlockRow,
  PromptBlockFieldsRow,
  PromptBlockRow,
} from './prisma/prisma-prompt-block.types';

// The library of blocks' mapper: the selects and the order its repositories read with, and the
// rows of the member's custom blocks and of the built-in ones reshaped into what the library and
// a super admin read; and a body, a change or a copy into what a write sends.
//
// A custom block as the library lists it.
export const promptBlockSelect = {
  id: true,
  name: true,
  description: true,
  actors: true,
  text: true,
} satisfies Prisma.PromptBlockSelect;

// A custom block's fields, as a change or a copy reads them.
export const promptBlockFieldsSelect = {
  name: true,
  description: true,
  actors: true,
  text: true,
} satisfies Prisma.PromptBlockSelect;

// A built-in block as the member's library lists it.
export const builtinBlockLibrarySelect = {
  id: true,
  name: true,
  description: true,
  actors: true,
  text: true,
} satisfies Prisma.BuiltinPromptBlockSelect;

// A built-in block as the super admin manages it.
export const builtinBlockSelect = {
  id: true,
  name: true,
  description: true,
  actors: true,
  text: true,
  position: true,
  updatedAt: true,
} satisfies Prisma.BuiltinPromptBlockSelect;

// A built-in block's fields, as a change or a copy reads them.
export const builtinBlockFieldsSelect = {
  name: true,
  description: true,
  actors: true,
  text: true,
  position: true,
} satisfies Prisma.BuiltinPromptBlockSelect;

// The library's order: the built-in blocks by their position, the member's by their name.
export const builtinBlockOrder = [
  { position: 'asc' },
  { id: 'asc' },
] satisfies Prisma.BuiltinPromptBlockOrderByWithRelationInput[];
export const promptBlockOrder = [
  { name: 'asc' },
  { id: 'asc' },
] satisfies Prisma.PromptBlockOrderByWithRelationInput[];

@Injectable()
export class PromptBlockMapper {
  toCustomView(row: PromptBlockRow): PromptBlockView {
    return {
      id: row.id,
      origin: 'custom',
      name: row.name,
      description: row.description,
      actors: this.actorsOf(row.actors),
      text: row.text,
    };
  }

  toBuiltinLibraryView(row: BuiltinBlockLibraryRow): PromptBlockView {
    return {
      id: row.id,
      origin: 'builtin',
      name: row.name,
      description: row.description,
      actors: this.actorsOf(row.actors),
      text: row.text,
    };
  }

  toBuiltinView(row: BuiltinBlockRow): BuiltinPromptBlockView {
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      actors: this.actorsOf(row.actors),
      text: row.text,
      position: row.position,
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  toFields(row: PromptBlockFieldsRow): PromptBlockFields {
    return {
      name: row.name,
      description: row.description,
      actors: this.actorsOf(row.actors),
      text: row.text,
    };
  }

  toBuiltinFields(row: BuiltinBlockFieldsRow): BuiltinBlockFields {
    return {
      name: row.name,
      description: row.description,
      actors: this.actorsOf(row.actors),
      text: row.text,
      position: row.position,
    };
  }

  // A built-in block as the source of a member's copy.
  toSourceFields(row: BuiltinBlockFieldsRow): PromptBlockFields {
    return {
      name: row.name,
      description: row.description,
      actors: this.actorsOf(row.actors),
      text: row.text,
    };
  }

  fromCreateBody(body: CreatePromptBlockBody): PromptBlockFields {
    return {
      name: body.name,
      description: body.description ?? null,
      actors: body.actors,
      text: body.text,
    };
  }

  // A copy of a block: its fields, under the name given.
  toCopy(source: PromptBlockFields, name: string): PromptBlockFields {
    return {
      name,
      description: source.description,
      actors: source.actors,
      text: source.text,
    };
  }

  // A custom block's fields once a change is applied: each field the change has, the current one for
  // each it has not; a description of null clears it.
  merged(current: PromptBlockFields, change: UpdatePromptBlockBody): PromptBlockFields {
    return {
      name: change.name ?? current.name,
      description: change.description === undefined ? current.description : change.description,
      actors: change.actors ?? current.actors,
      text: change.text ?? current.text,
    };
  }

  fromBuiltinBody(body: CreateBuiltinBlockBody): NewBuiltinBlock {
    return {
      id: body.id,
      name: body.name,
      description: body.description,
      actors: body.actors,
      text: body.text,
      position: body.position ?? null,
    };
  }

  // A built-in block's fields once a change is applied.
  mergedBuiltin(current: BuiltinBlockFields, change: UpdateBuiltinBlockBody): BuiltinBlockFields {
    return {
      name: change.name ?? current.name,
      description: change.description ?? current.description,
      actors: change.actors ?? current.actors,
      text: change.text ?? current.text,
      position: change.position ?? current.position,
    };
  }

  // The library's filter, the same for both tables: the blocks for the actor — every one when the query
  // names none —, whose name or description holds `q`, whatever the case (every one for an empty `q`).
  toLibraryWhere(
    query: PromptBlocksQuery,
  ): Prisma.BuiltinPromptBlockWhereInput & Prisma.PromptBlockWhereInput {
    return {
      AND: [
        this.actorWhereOf(query.actor),
        {
          OR: [
            { name: { contains: query.q, mode: 'insensitive' } },
            { description: { contains: query.q, mode: 'insensitive' } },
          ],
        },
      ],
    };
  }

  // No actor asked: every block, whatever its actors. Never `{ has: undefined }`, which Prisma refuses:
  // a list's filter must name one condition.
  private actorWhereOf(
    actor: ActorType | undefined,
  ): Prisma.BuiltinPromptBlockWhereInput & Prisma.PromptBlockWhereInput {
    return actor === undefined ? {} : { actors: { has: actor } };
  }

  toCreateData(owner: OwnerRef, fields: PromptBlockFields): Prisma.PromptBlockUncheckedCreateInput {
    return {
      tenantId: owner.tenantId,
      memberId: owner.memberId,
      name: fields.name,
      description: fields.description,
      actors: fields.actors,
      text: fields.text,
    };
  }

  toUpdateData(fields: PromptBlockFields): Prisma.PromptBlockUpdateManyMutationInput {
    return {
      name: fields.name,
      description: fields.description,
      actors: fields.actors,
      text: fields.text,
    };
  }

  toBuiltinCreateData(
    block: NewBuiltinBlock,
    position: number,
  ): Prisma.BuiltinPromptBlockCreateInput {
    return {
      id: block.id,
      name: block.name,
      description: block.description,
      actors: block.actors,
      text: block.text,
      position,
    };
  }

  toBuiltinUpdateData(
    fields: BuiltinBlockFields,
  ): Prisma.BuiltinPromptBlockUpdateManyMutationInput {
    return {
      name: fields.name,
      description: fields.description,
      actors: fields.actors,
      text: fields.text,
      position: fields.position,
    };
  }

  private actorsOf(actors: readonly string[]): ActorType[] {
    return blockActorsColumnSchema.parse(actors);
  }
}

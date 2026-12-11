import type { OwnerRef } from '../../tenancy/tenancy.interface';
import type { PromptBlockFields } from './prompt-blocks.interface';
import type { PromptBlockOrigin, PromptBlocksQuery, PromptBlockView } from './prompt-blocks.types';

// A member's library of blocks: the built-in ones, read, and their own, written by them alone — every
// read and write of a custom block names its member.
export abstract class PromptBlockRepository {
  // The built-in blocks in their order, then the member's by their name, as the query filters them.
  abstract library(owner: OwnerRef, query: PromptBlocksQuery): Promise<PromptBlockView[]>;

  // A custom block of the member's; refused PromptBlockNameTaken when they have one of the name.
  abstract create(owner: OwnerRef, fields: PromptBlockFields): Promise<PromptBlockView>;

  // A custom block's fields, in the transaction open; null when the member has none of the id.
  abstract fieldsOf(owner: OwnerRef, id: string): Promise<PromptBlockFields | null>;

  // The fields of a block to copy: a built-in one, or one of the member's.
  abstract sourceOf(
    owner: OwnerRef,
    origin: PromptBlockOrigin,
    id: string,
  ): Promise<PromptBlockFields | null>;

  // A custom block written with its fields, in the transaction open; null when the member has none of
  // the id; refused PromptBlockNameTaken when they have another of the name.
  abstract update(
    owner: OwnerRef,
    id: string,
    fields: PromptBlockFields,
  ): Promise<PromptBlockView | null>;

  // How many custom blocks of the member's were deleted: 1, or 0.
  abstract delete(owner: OwnerRef, id: string): Promise<number>;

  // Whether a built-in block has the id: why a change of the member's matched nothing.
  abstract isBuiltin(id: string): Promise<boolean>;
}

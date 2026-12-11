import type { BuiltinBlockFields, NewBuiltinBlock } from './prompt-blocks.interface';
import type { BuiltinPromptBlockView } from './platform-prompt-blocks.types';

// The built-in blocks, the platform's: written by a super admin alone, never at start.
export abstract class BuiltinPromptBlockRepository {
  // Every built-in block, in its order.
  abstract list(): Promise<BuiltinPromptBlockView[]>;

  // A built-in block, last in the library when its position is null, in the transaction open; refused
  // BuiltinBlockIdTaken or BuiltinBlockNameTaken.
  abstract create(block: NewBuiltinBlock): Promise<BuiltinPromptBlockView>;

  // A built-in block's fields, in the transaction open; null when none has the id.
  abstract fieldsOf(id: string): Promise<BuiltinBlockFields | null>;

  // A built-in block written with its fields, in the transaction open; null when none has the id;
  // refused BuiltinBlockNameTaken.
  abstract update(id: string, fields: BuiltinBlockFields): Promise<BuiltinPromptBlockView | null>;

  // How many built-in blocks were deleted: 1, or 0.
  abstract delete(id: string): Promise<number>;
}

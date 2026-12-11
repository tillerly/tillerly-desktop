import type { Prisma } from '../../../generated/prisma/client';
import type {
  builtinBlockFieldsSelect,
  builtinBlockLibrarySelect,
  builtinBlockSelect,
  promptBlockFieldsSelect,
  promptBlockSelect,
} from '../prompt-block.mapper';

export type PromptBlockRow = Prisma.PromptBlockGetPayload<{ select: typeof promptBlockSelect }>;
export type PromptBlockFieldsRow = Prisma.PromptBlockGetPayload<{
  select: typeof promptBlockFieldsSelect;
}>;
export type BuiltinBlockLibraryRow = Prisma.BuiltinPromptBlockGetPayload<{
  select: typeof builtinBlockLibrarySelect;
}>;
export type BuiltinBlockRow = Prisma.BuiltinPromptBlockGetPayload<{
  select: typeof builtinBlockSelect;
}>;
export type BuiltinBlockFieldsRow = Prisma.BuiltinPromptBlockGetPayload<{
  select: typeof builtinBlockFieldsSelect;
}>;

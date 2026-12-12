import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { PrismaTransactions } from '../../../prisma/prisma-transactions';
import { PrismaErrorsUtils } from '../../../prisma/utils/prisma-errors.utils';
import { BuiltinPromptBlockRepository } from '../builtin-prompt-block.repository';
import {
  builtinBlockFieldsSelect,
  builtinBlockOrder,
  builtinBlockSelect,
  PromptBlockMapper,
} from '../prompt-block.mapper';
import { BUILTIN_BLOCK_ID_KEY, BUILTIN_BLOCK_NAME_KEY } from '../prompt-blocks-internal.constants';
import { BuiltinBlockIdTaken, BuiltinBlockNameTaken } from '../prompt-blocks.errors';
import type { BuiltinBlockFields, NewBuiltinBlock } from '../prompt-blocks.interface';
import type { UniqueKeyRefusal } from '../prompt-blocks-internal.interface';
import type { BuiltinPromptBlockView } from '../platform-prompt-blocks.types';

// The built-in prompt blocks on PostgreSQL (`builtin_prompt_blocks`), which a super admin writes:
// listed in their order, a unique index's refusal read as its id or its name taken.
@Injectable()
export class PrismaBuiltinPromptBlockRepository extends BuiltinPromptBlockRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mapper: PromptBlockMapper,
    private readonly errors: PrismaErrorsUtils,
    private readonly transactions: PrismaTransactions,
  ) {
    super();
  }

  async list(): Promise<BuiltinPromptBlockView[]> {
    const rows = await this.prisma.builtinPromptBlock.findMany({
      select: builtinBlockSelect,
      orderBy: builtinBlockOrder,
    });
    return rows.map((row) => this.mapper.toBuiltinView(row));
  }

  // The last position read and the block written in the caller's transaction. Two blocks may share a
  // position — the library then orders them by id —: none is unique, so nothing is refused for it.
  async create(block: NewBuiltinBlock): Promise<BuiltinPromptBlockView> {
    const db = this.transactions.client();
    const last = await db.builtinPromptBlock.aggregate({ _max: { position: true } });
    return db.builtinPromptBlock
      .create({
        data: this.mapper.toBuiltinCreateData(
          block,
          block.position ?? (last._max.position ?? 0) + 1,
        ),
        select: builtinBlockSelect,
      })
      .then((row) => this.mapper.toBuiltinView(row))
      .catch((error: unknown) =>
        this.takenOf(error, [
          { index: BUILTIN_BLOCK_ID_KEY, refusal: () => new BuiltinBlockIdTaken(block.id) },
          { index: BUILTIN_BLOCK_NAME_KEY, refusal: () => new BuiltinBlockNameTaken(block.name) },
        ]),
      );
  }

  async fieldsOf(id: string): Promise<BuiltinBlockFields | null> {
    const row = await this.transactions.client().builtinPromptBlock.findUnique({
      where: { id },
      select: builtinBlockFieldsSelect,
    });
    return row && this.mapper.toBuiltinFields(row);
  }

  update(id: string, fields: BuiltinBlockFields): Promise<BuiltinPromptBlockView | null> {
    return this.transactions
      .client()
      .builtinPromptBlock.updateManyAndReturn({
        where: { id },
        data: this.mapper.toBuiltinUpdateData(fields),
        select: builtinBlockSelect,
      })
      .then((rows) => rows.map((row) => this.mapper.toBuiltinView(row)).at(0) ?? null)
      .catch((error: unknown) =>
        this.takenOf(error, [
          { index: BUILTIN_BLOCK_NAME_KEY, refusal: () => new BuiltinBlockNameTaken(fields.name) },
        ]),
      );
  }

  async delete(id: string): Promise<number> {
    const { count } = await this.prisma.builtinPromptBlock.deleteMany({ where: { id } });
    return count;
  }

  // A write a unique index refused is that index's refusal; any other failure is the write's own.
  private takenOf(error: unknown, keys: readonly UniqueKeyRefusal[]): Promise<never> {
    return Promise.reject(
      keys.find(({ index }) => this.errors.isUniqueViolationOf(error, index))?.refusal() ?? error,
    );
  }
}

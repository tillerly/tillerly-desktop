import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { PrismaTransactions } from '../../../prisma/prisma-transactions';
import { PrismaErrorsUtils } from '../../../prisma/utils/prisma-errors.utils';
import type { OwnerRef } from '../../../tenancy/tenancy.interface';
import {
  builtinBlockFieldsSelect,
  builtinBlockLibrarySelect,
  builtinBlockOrder,
  PromptBlockMapper,
  promptBlockFieldsSelect,
  promptBlockOrder,
  promptBlockSelect,
} from '../prompt-block.mapper';
import { PromptBlockRepository } from '../prompt-block.repository';
import { PROMPT_BLOCK_NAME_KEY } from '../prompt-blocks-internal.constants';
import { PromptBlockNameTaken } from '../prompt-blocks.errors';
import type { PromptBlockFields } from '../prompt-blocks.interface';
import type { PromptBlockOrigin, PromptBlocksQuery, PromptBlockView } from '../prompt-blocks.types';

// A member's own prompt blocks on PostgreSQL (`prompt_blocks`), and the built-in rows their library
// reads beside them; every statement of a member's block names the member.
@Injectable()
export class PrismaPromptBlockRepository extends PromptBlockRepository {
  // Where a block to copy is read, by its origin: the member's own named in its `where`.
  private readonly sources: Record<
    PromptBlockOrigin,
    (owner: OwnerRef, id: string) => Promise<PromptBlockFields | null>
  > = {
    builtin: async (_owner, id) => {
      const row = await this.prisma.builtinPromptBlock.findUnique({
        where: { id },
        select: builtinBlockFieldsSelect,
      });
      return row && this.mapper.toSourceFields(row);
    },
    custom: async ({ memberId }, id) => {
      const row = await this.prisma.promptBlock.findFirst({
        where: { id, memberId },
        select: promptBlockFieldsSelect,
      });
      return row && this.mapper.toFields(row);
    },
  };

  constructor(
    private readonly prisma: PrismaService,
    private readonly mapper: PromptBlockMapper,
    private readonly errors: PrismaErrorsUtils,
    private readonly transactions: PrismaTransactions,
  ) {
    super();
  }

  // Two statements, whatever the number of blocks: the built-in ones and the member's.
  async library({ memberId }: OwnerRef, query: PromptBlocksQuery): Promise<PromptBlockView[]> {
    const where = this.mapper.toLibraryWhere(query);
    const [builtins, customs] = await Promise.all([
      this.prisma.builtinPromptBlock.findMany({
        where,
        select: builtinBlockLibrarySelect,
        orderBy: builtinBlockOrder,
      }),
      this.prisma.promptBlock.findMany({
        where: { AND: [{ memberId }, where] },
        select: promptBlockSelect,
        orderBy: promptBlockOrder,
      }),
    ]);
    return builtins
      .map((row) => this.mapper.toBuiltinLibraryView(row))
      .concat(customs.map((row) => this.mapper.toCustomView(row)));
  }

  // One statement: the unique (member_id, name) refuses a second block of the name.
  create(owner: OwnerRef, fields: PromptBlockFields): Promise<PromptBlockView> {
    return this.transactions
      .client()
      .promptBlock.create({
        data: this.mapper.toCreateData(owner, fields),
        select: promptBlockSelect,
      })
      .then((row) => this.mapper.toCustomView(row))
      .catch((error: unknown) => this.nameTakenOf(error, fields.name));
  }

  async fieldsOf({ memberId }: OwnerRef, id: string): Promise<PromptBlockFields | null> {
    const row = await this.transactions.client().promptBlock.findFirst({
      where: { id, memberId },
      select: promptBlockFieldsSelect,
    });
    return row && this.mapper.toFields(row);
  }

  sourceOf(
    owner: OwnerRef,
    origin: PromptBlockOrigin,
    id: string,
  ): Promise<PromptBlockFields | null> {
    return this.sources[origin](owner, id);
  }

  update(
    { memberId }: OwnerRef,
    id: string,
    fields: PromptBlockFields,
  ): Promise<PromptBlockView | null> {
    return this.transactions
      .client()
      .promptBlock.updateManyAndReturn({
        where: { id, memberId },
        data: this.mapper.toUpdateData(fields),
        select: promptBlockSelect,
      })
      .then((rows) => rows.map((row) => this.mapper.toCustomView(row)).at(0) ?? null)
      .catch((error: unknown) => this.nameTakenOf(error, fields.name));
  }

  async delete({ memberId }: OwnerRef, id: string): Promise<number> {
    const { count } = await this.prisma.promptBlock.deleteMany({ where: { id, memberId } });
    return count;
  }

  async isBuiltin(id: string): Promise<boolean> {
    return (await this.transactions.client().builtinPromptBlock.count({ where: { id } })) > 0;
  }

  // A write the unique (member_id, name) refused is the name taken; any other failure is the write's.
  private nameTakenOf(error: unknown, name: string): Promise<never> {
    return Promise.reject(
      this.errors.isUniqueViolationOf(error, PROMPT_BLOCK_NAME_KEY)
        ? new PromptBlockNameTaken(name)
        : error,
    );
  }
}

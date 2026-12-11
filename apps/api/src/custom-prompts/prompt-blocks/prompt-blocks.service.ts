import { Injectable } from '@nestjs/common';
import { assertAffectedOr, assertFound, assertFoundOr, assertNoRefusal } from '../../common/assert';
import { Transactions } from '../../prisma/transactions';
import type { OwnerRef } from '../../tenancy/tenancy.interface';
import { PromptBlockRulesUtils } from '../utils/prompt-block-rules.utils';
import { PromptBlockMapper } from './prompt-block.mapper';
import { PromptBlockRepository } from './prompt-block.repository';
import { BuiltinBlockReadOnly, PromptBlockNotFound } from './prompt-blocks.errors';
import type { PromptBlockFields } from './prompt-blocks.interface';
import type {
  CreatePromptBlockBody,
  PromptBlockOrigin,
  PromptBlocksQuery,
  UpdatePromptBlockBody,
  PromptBlockView,
} from './prompt-blocks.types';

// A member's library of blocks: the platform's built-in blocks, read-only here, and their own
// custom blocks, theirs alone to make, copy, change and delete. A block is refused when it names a
// placeholder none of its actors' sessions fills, or a tool of the workflow MCP server its actors are
// given (PromptBlockRulesUtils). Inserted into a prompt, a block's text is copied: changing or deleting
// a block never touches a prompt or a version.
@Injectable()
export class PromptBlocksService {
  constructor(
    private readonly blocks: PromptBlockRepository,
    private readonly mapper: PromptBlockMapper,
    private readonly rules: PromptBlockRulesUtils,
    private readonly transactions: Transactions,
  ) {}

  library(owner: OwnerRef, query: PromptBlocksQuery): Promise<PromptBlockView[]> {
    return this.blocks.library(owner, query);
  }

  create(owner: OwnerRef, body: CreatePromptBlockBody): Promise<PromptBlockView> {
    return this.write(owner, this.mapper.fromCreateBody(body));
  }

  // A custom copy of a built-in block or of one of the member's, named after it.
  async duplicate(
    owner: OwnerRef,
    id: string,
    origin: PromptBlockOrigin,
  ): Promise<PromptBlockView> {
    const source = assertFound(
      await this.blocks.sourceOf(owner, origin, id),
      () => new PromptBlockNotFound(id),
    );
    return this.write(owner, this.mapper.toCopy(source, this.rules.copyNameOf(source.name)));
  }

  // The block read, changed and checked whole in one transaction: a change of its actors alone is
  // checked against its text, and a change written meanwhile is a conflict, run again.
  update(owner: OwnerRef, id: string, change: UpdatePromptBlockBody): Promise<PromptBlockView> {
    return this.transactions.run(async () => {
      const current = await assertFoundOr(await this.blocks.fieldsOf(owner, id), () =>
        this.whyNotFound(id),
      );
      const fields = this.mapper.merged(current, change);
      assertNoRefusal(this.rules.refusalOf(fields));
      return assertFound(
        await this.blocks.update(owner, id, fields),
        () => new PromptBlockNotFound(id),
      );
    });
  }

  async delete(owner: OwnerRef, id: string): Promise<void> {
    await assertAffectedOr(await this.blocks.delete(owner, id), () => this.whyNotFound(id));
  }

  // Async, so that a refusal is a rejected promise, as every caller awaits it, never a throw.
  private async write(owner: OwnerRef, fields: PromptBlockFields): Promise<PromptBlockView> {
    assertNoRefusal(this.rules.refusalOf(fields));
    return this.blocks.create(owner, fields);
  }

  private async whyNotFound(id: string): Promise<BuiltinBlockReadOnly | PromptBlockNotFound> {
    return this.rules.whyNotChanged(id, await this.blocks.isBuiltin(id));
  }
}

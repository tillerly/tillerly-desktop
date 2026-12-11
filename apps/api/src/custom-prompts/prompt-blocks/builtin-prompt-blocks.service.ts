import { Injectable } from '@nestjs/common';
import { assertAffected, assertFound, assertNoRefusal } from '../../common/assert';
import { Transactions } from '../../prisma/transactions';
import { PromptBlockRulesUtils } from '../utils/prompt-block-rules.utils';
import { BuiltinPromptBlockRepository } from './builtin-prompt-block.repository';
import { PromptBlockMapper } from './prompt-block.mapper';
import { BuiltinBlockNotFound } from './prompt-blocks.errors';
import type {
  CreateBuiltinBlockBody,
  UpdateBuiltinBlockBody,
  BuiltinPromptBlockView,
} from './platform-prompt-blocks.types';

// The built-in blocks, the platform's: the same for every organization, created, changed,
// reordered and deleted by a super admin through the platform API (PlatformService), with no release.
// Checked as a member's block is (PromptBlockRulesUtils). Exported to the platform: the rows are this
// module's.
@Injectable()
export class BuiltinPromptBlocksService {
  constructor(
    private readonly blocks: BuiltinPromptBlockRepository,
    private readonly mapper: PromptBlockMapper,
    private readonly rules: PromptBlockRulesUtils,
    private readonly transactions: Transactions,
  ) {}

  list(): Promise<BuiltinPromptBlockView[]> {
    return this.blocks.list();
  }

  create(body: CreateBuiltinBlockBody): Promise<BuiltinPromptBlockView> {
    assertNoRefusal(this.rules.refusalOf(body));
    return this.transactions.run(() => this.blocks.create(this.mapper.fromBuiltinBody(body)));
  }

  // The block read, changed and checked whole in one transaction, as a member's.
  update(id: string, change: UpdateBuiltinBlockBody): Promise<BuiltinPromptBlockView> {
    return this.transactions.run(async () => {
      const current = assertFound(
        await this.blocks.fieldsOf(id),
        () => new BuiltinBlockNotFound(id),
      );
      const fields = this.mapper.mergedBuiltin(current, change);
      assertNoRefusal(this.rules.refusalOf(fields));
      return assertFound(await this.blocks.update(id, fields), () => new BuiltinBlockNotFound(id));
    });
  }

  async delete(id: string): Promise<void> {
    assertAffected(await this.blocks.delete(id), () => new BuiltinBlockNotFound(id));
  }
}

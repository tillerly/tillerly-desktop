import { Body, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { TenantController } from '../../tenants/tenant-controller.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { CurrentMemberOf } from '../../members/current-member.decorator';
import type { CurrentMember } from '../../members/members.interface';
import { PromptBlocksService } from './prompt-blocks.service';
import type {
  CreatePromptBlockBody,
  DuplicatePromptBlockBody,
  PromptBlocksQuery,
  UpdatePromptBlockBody,
  PromptBlockView,
} from './prompt-blocks.types';
import {
  createPromptBlockBodySchema,
  duplicatePromptBlockBodySchema,
  promptBlockIdParamSchema,
  promptBlocksQuerySchema,
  updatePromptBlockBodySchema,
} from './prompt-blocks.validators';

// /api/prompt-blocks: the member's library of blocks — the platform's built-in ones, read-only here,
// and their own custom blocks, read and changed by them alone.
@TenantController('prompt-blocks')
export class PromptBlocksController {
  constructor(private readonly blocks: PromptBlocksService) {}

  @Get()
  library(
    @CurrentMemberOf() member: CurrentMember,
    @Query(new ZodValidationPipe(promptBlocksQuerySchema)) query: PromptBlocksQuery,
  ): Promise<PromptBlockView[]> {
    return this.blocks.library(member, query);
  }

  @Post()
  create(
    @CurrentMemberOf() member: CurrentMember,
    @Body(new ZodValidationPipe(createPromptBlockBodySchema)) body: CreatePromptBlockBody,
  ): Promise<PromptBlockView> {
    return this.blocks.create(member, body);
  }

  // A custom copy of a built-in block or of one of the member's.
  @Post(':id/duplicate')
  duplicate(
    @CurrentMemberOf() member: CurrentMember,
    @Param('id', new ZodValidationPipe(promptBlockIdParamSchema)) id: string,
    @Body(new ZodValidationPipe(duplicatePromptBlockBodySchema)) body: DuplicatePromptBlockBody,
  ): Promise<PromptBlockView> {
    return this.blocks.duplicate(member, id, body.origin);
  }

  // A custom block's only: a built-in one is refused.
  @Patch(':id')
  update(
    @CurrentMemberOf() member: CurrentMember,
    @Param('id', new ZodValidationPipe(promptBlockIdParamSchema)) id: string,
    @Body(new ZodValidationPipe(updatePromptBlockBodySchema)) body: UpdatePromptBlockBody,
  ): Promise<PromptBlockView> {
    return this.blocks.update(member, id, body);
  }

  // A custom block's only: a built-in one is refused.
  @Delete(':id')
  @HttpCode(204)
  delete(
    @CurrentMemberOf() member: CurrentMember,
    @Param('id', new ZodValidationPipe(promptBlockIdParamSchema)) id: string,
  ): Promise<void> {
    return this.blocks.delete(member, id);
  }
}

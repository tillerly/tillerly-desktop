import { Body, Delete, Get, HttpCode, Param, Patch, Post, Put } from '@nestjs/common';
import { TenantController } from '../tenants/tenant-controller.decorator';
import type { ActorType } from '../actors/actors.types';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { CurrentMemberOf } from '../members/current-member.decorator';
import type { CurrentMember } from '../members/members.interface';
import { CustomPromptsService } from './custom-prompts.service';
import type {
  ActivateVersionBody,
  CreatePromptBody,
  RenamePromptBody,
  SaveDraftBody,
  SaveVersionBody,
  DraftSavedView,
  PromptLibraryView,
  PromptVersionView,
  PromptView,
} from './custom-prompts.types';
import {
  activateVersionBodySchema,
  createPromptBodySchema,
  promptActorParamSchema,
  renamePromptBodySchema,
  saveDraftBodySchema,
  saveVersionBodySchema,
  versionNumberParamSchema,
} from './custom-prompts.validators';

// /api/prompts: the member's own Custom prompts, their drafts, versions and active ones — read and
// changed by them alone. The routes of /active/:actorType come first: an id is never `active`.
@TenantController('prompts')
export class CustomPromptsController {
  constructor(private readonly prompts: CustomPromptsService) {}

  @Get()
  library(@CurrentMemberOf() member: CurrentMember): Promise<PromptLibraryView> {
    return this.prompts.library(member);
  }

  @Put('active/:actorType')
  @HttpCode(204)
  activate(
    @CurrentMemberOf() member: CurrentMember,
    @Param('actorType', new ZodValidationPipe(promptActorParamSchema)) actorType: ActorType,
    @Body(new ZodValidationPipe(activateVersionBodySchema)) body: ActivateVersionBody,
  ): Promise<void> {
    return this.prompts.activate(member, actorType, body.versionId);
  }

  // Back to the default.
  @Delete('active/:actorType')
  @HttpCode(204)
  deactivate(
    @CurrentMemberOf() member: CurrentMember,
    @Param('actorType', new ZodValidationPipe(promptActorParamSchema)) actorType: ActorType,
  ): Promise<void> {
    return this.prompts.deactivate(member, actorType);
  }

  @Post()
  create(
    @CurrentMemberOf() member: CurrentMember,
    @Body(new ZodValidationPipe(createPromptBodySchema)) body: CreatePromptBody,
  ): Promise<PromptView> {
    return this.prompts.create(member, body);
  }

  @Get(':id')
  view(@CurrentMemberOf() member: CurrentMember, @Param('id') id: string): Promise<PromptView> {
    return this.prompts.view(member, id);
  }

  @Patch(':id')
  rename(
    @CurrentMemberOf() member: CurrentMember,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(renamePromptBodySchema)) body: RenamePromptBody,
  ): Promise<PromptView> {
    return this.prompts.rename(member, id, body.name);
  }

  // Archived: out of the library, its versions kept.
  @Delete(':id')
  @HttpCode(204)
  archive(@CurrentMemberOf() member: CurrentMember, @Param('id') id: string): Promise<void> {
    return this.prompts.archive(member, id);
  }

  @Put(':id/draft')
  saveDraft(
    @CurrentMemberOf() member: CurrentMember,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(saveDraftBodySchema)) body: SaveDraftBody,
  ): Promise<DraftSavedView> {
    return this.prompts.saveDraft(member, id, body);
  }

  @Post(':id/versions')
  saveVersion(
    @CurrentMemberOf() member: CurrentMember,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(saveVersionBodySchema)) body: SaveVersionBody,
  ): Promise<PromptVersionView> {
    return this.prompts.saveVersion(member, id, body.description ?? null);
  }

  @Get(':id/versions/:number')
  version(
    @CurrentMemberOf() member: CurrentMember,
    @Param('id') id: string,
    @Param('number', new ZodValidationPipe(versionNumberParamSchema)) number: number,
  ): Promise<PromptVersionView> {
    return this.prompts.version(member, id, number);
  }

  @Post(':id/versions/:number/restore')
  restore(
    @CurrentMemberOf() member: CurrentMember,
    @Param('id') id: string,
    @Param('number', new ZodValidationPipe(versionNumberParamSchema)) number: number,
  ): Promise<PromptVersionView> {
    return this.prompts.restore(member, id, number);
  }
}

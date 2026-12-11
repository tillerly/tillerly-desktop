import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { PLATFORM_PATH } from '../common/platform.constants';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import type {
  CreateBuiltinBlockBody,
  UpdateBuiltinBlockBody,
  BuiltinPromptBlockView,
} from '../custom-prompts/prompt-blocks/platform-prompt-blocks.types';
import {
  builtinBlockIdSchema,
  createBuiltinBlockBodySchema,
  updateBuiltinBlockBodySchema,
} from '../custom-prompts/prompt-blocks/platform-prompt-blocks.validators';
import { SignedInByToken } from '../members/signed-in-by-token.decorator';
import { PlatformService } from './platform.service';
import { PlatformAccessGuard } from './platform-access.guard';

// The built-in blocks of the Prompt Studio's library, the platform's: a super admin's, guarded
// as PlatformController is (D114, D116) — with the platform's token from the server, or signed in on
// the control panel. A member is refused.
@Controller(`${PLATFORM_PATH}/prompt-blocks`)
@SignedInByToken()
@UseGuards(PlatformAccessGuard)
export class PlatformPromptBlocksController {
  constructor(private readonly platform: PlatformService) {}

  // Every built-in block, in its order.
  @Get()
  list(): Promise<BuiltinPromptBlockView[]> {
    return this.platform.listBuiltinBlocks();
  }

  @Post()
  create(
    @Body(new ZodValidationPipe(createBuiltinBlockBodySchema)) body: CreateBuiltinBlockBody,
  ): Promise<BuiltinPromptBlockView> {
    return this.platform.createBuiltinBlock(body);
  }

  // Its fields and its position; never its id.
  @Patch(':id')
  update(
    @Param('id', new ZodValidationPipe(builtinBlockIdSchema)) id: string,
    @Body(new ZodValidationPipe(updateBuiltinBlockBodySchema)) body: UpdateBuiltinBlockBody,
  ): Promise<BuiltinPromptBlockView> {
    return this.platform.updateBuiltinBlock(id, body);
  }

  // Copies already inserted into prompts, and members' duplicates, stay as they are.
  @Delete(':id')
  @HttpCode(204)
  delete(@Param('id', new ZodValidationPipe(builtinBlockIdSchema)) id: string): Promise<void> {
    return this.platform.deleteBuiltinBlock(id);
  }
}

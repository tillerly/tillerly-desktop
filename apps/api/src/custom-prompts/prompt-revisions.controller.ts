import { Get, Param } from '@nestjs/common';
import { TenantController } from '../tenants/tenant-controller.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { revisionHashParamSchema } from './custom-prompts.validators';
import { PromptRevisionsService } from './prompt-revisions.service';
import type { PromptRevisionView } from './custom-prompts.types';

// /api/prompt-revisions/:hash: a text a Default prompt's part has had — the code's, the same for every
// organization —, for a member to read what a Custom prompt was made from.
@TenantController('prompt-revisions')
export class PromptRevisionsController {
  constructor(private readonly revisions: PromptRevisionsService) {}

  @Get(':hash')
  revision(
    @Param('hash', new ZodValidationPipe(revisionHashParamSchema)) hash: string,
  ): Promise<PromptRevisionView> {
    return this.revisions.revision(hash);
  }
}

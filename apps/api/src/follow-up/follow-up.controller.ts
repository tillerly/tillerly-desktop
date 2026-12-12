import { Body, Param, Post } from '@nestjs/common';
import { TenantController } from '../tenants/tenant-controller.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { idParamSchema } from '../common/common.validators';
import { answerQuestionsBodySchema } from '../work/stops/stops.validators';
import type { AnswerQuestionsBody } from '../work/stops/stops.types';
import { FollowUpService } from './follow-up.service';
import { CurrentMemberOf } from '../members/current-member.decorator';
import type { CurrentMember } from '../members/members.interface';
import type { ResumeResult } from '../work/work.types';

// Resume by hand and the answers to a stopped session's questions (D159), under the tenant: `POST
// /api/tenants/:tenantId/tickets/:id/resume` and `…/human-actions/:id/answers`.
@TenantController('')
export class FollowUpController {
  constructor(private readonly followUps: FollowUpService) {}

  @Post('tickets/:id/resume')
  resume(
    @Param('id', new ZodValidationPipe(idParamSchema)) id: string,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<ResumeResult> {
    return this.followUps.resume(member, id);
  }

  // The answers to a stopped session's questions, which resume its ticket (D159).
  @Post('human-actions/:id/answers')
  answer(
    @Param('id', new ZodValidationPipe(idParamSchema)) id: string,
    @Body(new ZodValidationPipe(answerQuestionsBodySchema)) body: AnswerQuestionsBody,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<ResumeResult> {
    return this.followUps.answer(member, id, body);
  }
}

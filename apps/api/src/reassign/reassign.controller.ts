import { Body, Get, HttpCode, Param, Post } from '@nestjs/common';
import { OrganizationOnly } from '../members/organization-only.decorator';
import { TenantController } from '../tenants/tenant-controller.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { CurrentMemberOf } from '../members/current-member.decorator';
import type { CurrentMember } from '../members/members.interface';
import { ReassignService } from './reassign.service';
import type { ReassignBody, PlanAssigneesView } from './reassign.types';
import { reassignBodySchema } from './reassign.validators';
import { Online } from '../entitlements/online.decorator';

// A plan's Reassign, under the plan's own routes: a Builder ticket's is its plan's.
@TenantController('plans')
@OrganizationOnly()
// A route of the phase 2 (D185): refused to a user without `online`.
@Online()
export class ReassignController {
  constructor(private readonly reassign: ReassignService) {}

  @Get(':id/assignees')
  assignees(
    @Param('id') id: string,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<PlanAssigneesView> {
    return this.reassign.assignees(member, id);
  }

  @Post(':id/reassign')
  @HttpCode(204)
  reassignPlan(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(reassignBodySchema)) body: ReassignBody,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<void> {
    return this.reassign.reassign(member, id, body);
  }
}

import { Get, HttpCode, Param, Post } from '@nestjs/common';
import { OrganizationOnly } from '../members/organization-only.decorator';
import { TenantController } from '../tenants/tenant-controller.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { CurrentMemberOf } from '../members/current-member.decorator';
import type { CurrentMember } from '../members/members.interface';
import { memberIdParamSchema } from '../members/members.validators';
import { OrganizationAdmin } from '../members/organization-admin.decorator';
import { WithoutTeam } from '../members/without-team.decorator';
import { DeactivationService } from './deactivation.service';
import type { DeactivationView } from './deactivation.types';
import { Online } from '../entitlements/online.decorator';

// A member's deactivation (D74, 7.4c), under the members' routes: an organization admin's, read when
// its dialog opens, then written.
@TenantController('members')
@OrganizationOnly()
// A route of the phase 2 (D185): refused to a user without `online`.
@Online()
@WithoutTeam()
export class DeactivationController {
  constructor(private readonly deactivation: DeactivationService) {}

  @Get(':id/deactivation')
  @OrganizationAdmin()
  liveWork(
    @Param('id', new ZodValidationPipe(memberIdParamSchema)) id: string,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<DeactivationView> {
    return this.deactivation.liveWork(member, id);
  }

  @Post(':id/deactivate')
  @HttpCode(204)
  @OrganizationAdmin()
  deactivate(
    @Param('id', new ZodValidationPipe(memberIdParamSchema)) id: string,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<void> {
    return this.deactivation.deactivate(member, id);
  }
}

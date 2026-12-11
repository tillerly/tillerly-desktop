import { Body, Get, Param, Patch } from '@nestjs/common';
import { OrganizationOnly } from './organization-only.decorator';
import { TenantController } from '../tenants/tenant-controller.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { CurrentMemberOf } from './current-member.decorator';
import type { CurrentMember } from './members.interface';
import { MembersService } from './members.service';
import type { MemberRoleBody, MemberView } from './members.types';
import { memberIdParamSchema, memberRoleBodySchema } from './members.validators';
import { OrganizationAdmin } from './organization-admin.decorator';
import { WithoutTeam } from './without-team.decorator';
import { Online } from '../entitlements/online.decorator';

// The organization's members (D50): every member sees them, an organization admin sets their role.
@TenantController('members')
@OrganizationOnly()
// A route of the phase 2 (D185): refused to a user without `online`.
@Online()
@WithoutTeam()
export class MembersController {
  constructor(private readonly members: MembersService) {}

  @Get()
  list(@CurrentMemberOf() member: CurrentMember): Promise<MemberView[]> {
    return this.members.list(member);
  }

  @Patch(':id/role')
  @OrganizationAdmin()
  setRole(
    @Param('id', new ZodValidationPipe(memberIdParamSchema)) id: string,
    @Body(new ZodValidationPipe(memberRoleBodySchema)) body: MemberRoleBody,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<MemberView> {
    return this.members.setRole(member, id, body);
  }
}

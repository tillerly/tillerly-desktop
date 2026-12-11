import { Param, Post } from '@nestjs/common';
import { OrganizationOnly } from '../members/organization-only.decorator';
import { TenantController } from '../tenants/tenant-controller.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { CurrentMemberOf } from '../members/current-member.decorator';
import type { CurrentMember } from '../members/members.interface';
import { OrganizationAdmin } from '../members/organization-admin.decorator';
import { WithoutTeam } from '../members/without-team.decorator';
import { PasswordLinksService } from './password-links.service';
import { memberIdParamSchema } from '../members/members.validators';
import type { PasswordLinkView } from './password-links.types';
import { Online } from '../entitlements/online.decorator';

// An organization admin's password link for a member of theirs: Settings › Teams › Members.
@TenantController('members')
@OrganizationOnly()
// A route of the phase 2 (D185): refused to a user without `online`.
@Online()
@WithoutTeam()
export class MemberPasswordLinkController {
  constructor(private readonly links: PasswordLinksService) {}

  @Post(':id/password-link')
  @OrganizationAdmin()
  issue(
    @Param('id', new ZodValidationPipe(memberIdParamSchema)) id: string,
    @CurrentMemberOf() admin: CurrentMember,
  ): Promise<PasswordLinkView> {
    return this.links.issueForMember(admin, id);
  }
}

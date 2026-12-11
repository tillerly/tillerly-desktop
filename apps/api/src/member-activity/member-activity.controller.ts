import { Get } from '@nestjs/common';
import { OrganizationOnly } from '../members/organization-only.decorator';
import { TenantController } from '../tenants/tenant-controller.decorator';
import { CurrentMemberOf } from '../members/current-member.decorator';
import type { CurrentMember } from '../members/members.interface';
import { WithoutTeam } from '../members/without-team.decorator';
import { MemberActivityService } from './member-activity.service';
import type { MemberActivityView } from './member-activity.types';
import { Online } from '../entitlements/online.decorator';

// What the organization's members are doing, under the members' routes: every member reads
// it, as they read the members (D50), a member of no team too — Settings › Teams is theirs (D51).
@TenantController('members')
@OrganizationOnly()
// A route of the phase 2 (D185): refused to a user without `online`.
@Online()
@WithoutTeam()
export class MemberActivityController {
  constructor(private readonly activity: MemberActivityService) {}

  @Get('activity')
  list(@CurrentMemberOf() member: CurrentMember): Promise<MemberActivityView[]> {
    return this.activity.list(member);
  }
}

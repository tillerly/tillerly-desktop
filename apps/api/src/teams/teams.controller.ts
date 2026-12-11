import { Body, Delete, Get, Param, Patch, Post, Put } from '@nestjs/common';
import { OrganizationOnly } from '../members/organization-only.decorator';
import { TenantController } from '../tenants/tenant-controller.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { CurrentMemberOf } from '../members/current-member.decorator';
import type { CurrentMember } from '../members/members.interface';
import { OrganizationAdmin } from '../members/organization-admin.decorator';
import { WithoutTeam } from '../members/without-team.decorator';
import { TeamsService } from './teams.service';
import type { TeamBody, TeamMemberBody, TeamView } from './teams.types';
import { memberIdParamSchema } from '../members/members.validators';
import { teamBodySchema, teamIdParamSchema, teamMemberBodySchema } from './teams.validators';
import { Online } from '../entitlements/online.decorator';

// The organization's teams (D50). A member of no team reaches them: an admin makes the first team
// before anyone is in one.
@TenantController('teams')
@OrganizationOnly()
// A route of the phase 2 (D185): refused to a user without `online`.
@Online()
@WithoutTeam()
export class TeamsController {
  constructor(private readonly teams: TeamsService) {}

  @Get()
  list(@CurrentMemberOf() member: CurrentMember): Promise<TeamView[]> {
    return this.teams.list(member);
  }

  @Post()
  @OrganizationAdmin()
  create(
    @Body(new ZodValidationPipe(teamBodySchema)) body: TeamBody,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<TeamView> {
    return this.teams.create(member, body);
  }

  @Patch(':id')
  @OrganizationAdmin()
  rename(
    @Param('id', new ZodValidationPipe(teamIdParamSchema)) id: string,
    @Body(new ZodValidationPipe(teamBodySchema)) body: TeamBody,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<TeamView> {
    return this.teams.rename(member, id, body);
  }

  @Put(':id/members/:memberId')
  setMember(
    @Param('id', new ZodValidationPipe(teamIdParamSchema)) id: string,
    @Param('memberId', new ZodValidationPipe(memberIdParamSchema)) memberId: string,
    @Body(new ZodValidationPipe(teamMemberBodySchema)) body: TeamMemberBody,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<TeamView> {
    return this.teams.setMember(member, id, memberId, body);
  }

  @Delete(':id/members/:memberId')
  removeMember(
    @Param('id', new ZodValidationPipe(teamIdParamSchema)) id: string,
    @Param('memberId', new ZodValidationPipe(memberIdParamSchema)) memberId: string,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<TeamView> {
    return this.teams.removeMember(member, id, memberId);
  }
}

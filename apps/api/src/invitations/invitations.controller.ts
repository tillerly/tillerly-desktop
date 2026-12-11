import { Body, Delete, Get, HttpCode, Param, Post } from '@nestjs/common';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { CurrentMemberOf } from '../members/current-member.decorator';
import { OrganizationOnly } from '../members/organization-only.decorator';
import { WithoutTeam } from '../members/without-team.decorator';
import type { CurrentMember } from '../members/members.interface';
import { TenantController } from '../tenants/tenant-controller.decorator';
import { InvitationsService } from './invitations.service';
import type {
  CreateInvitationBody,
  CreatedInvitationView,
  InvitationLinkView,
  InvitationView,
} from './invitations.types';
import { createInvitationBodySchema, invitationIdParamSchema } from './invitations.validators';
import { Online } from '../entitlements/online.decorator';

// The organization's invitations (D42, D50): a member of no team reaches them, since an admin
// invites before anyone is in a team; a person's own tenant has none. Their links are
// InvitationLinksController's.
@TenantController('invitations')
@WithoutTeam()
@OrganizationOnly()
// A route of the phase 2 (D185): refused to a user without `online`.
@Online()
export class InvitationsController {
  constructor(private readonly invitations: InvitationsService) {}

  @Post()
  invite(
    @Body(new ZodValidationPipe(createInvitationBodySchema)) body: CreateInvitationBody,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<CreatedInvitationView> {
    return this.invitations.invite(member, body);
  }

  @Get()
  list(@CurrentMemberOf() member: CurrentMember): Promise<InvitationView[]> {
    return this.invitations.list(member);
  }

  @Get(':id/link')
  link(
    @Param('id', new ZodValidationPipe(invitationIdParamSchema)) id: string,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<InvitationLinkView> {
    return this.invitations.link(member, id);
  }

  @Delete(':id')
  @HttpCode(204)
  revoke(
    @Param('id', new ZodValidationPipe(invitationIdParamSchema)) id: string,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<void> {
    return this.invitations.revoke(member, id);
  }
}

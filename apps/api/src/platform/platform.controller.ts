import { Body, Controller, Delete, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { PLATFORM_PATH } from '../common/platform.constants';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import type { CreatedInvitationView, InvitationLinkView } from '../invitations/invitations.types';
import type { PlatformInvitationBody } from '../invitations/platform-invitations.types';
import { platformInvitationBodySchema } from '../invitations/platform-invitations.validators';
import { SignedInByToken } from '../members/signed-in-by-token.decorator';
import type {
  CreateOrganizationBody,
  OrganizationView,
} from '../organizations/organizations.types';
import { createOrganizationBodySchema } from '../organizations/organizations.validators';
import { PlatformService } from './platform.service';
import { PlatformAccessGuard } from './platform-access.guard';
import {
  platformInvitationIdParamSchema,
  platformMemberIdParamSchema,
  platformOrganizationIdParamSchema,
} from './platform.validators';
import type { PlatformOrganizationRegistry, PlatformOrganizationSummary } from './platform.types';
import type { PasswordLinkView } from '../password-links/password-links.types';

// The platform API (D114, D116): a super admin's, with the platform's token from the server (curl,
// Postman), or signed in on the control panel — no member, so the member guard leaves it alone and
// the platform's own guard tells the two apart.
@Controller(`${PLATFORM_PATH}/organizations`)
@SignedInByToken()
@UseGuards(PlatformAccessGuard)
export class PlatformController {
  constructor(private readonly platform: PlatformService) {}

  @Post()
  create(
    @Body(new ZodValidationPipe(createOrganizationBodySchema)) body: CreateOrganizationBody,
  ): Promise<OrganizationView> {
    return this.platform.createOrganization(body);
  }

  @Get()
  list(): Promise<PlatformOrganizationSummary[]> {
    return this.platform.listOrganizations();
  }

  @Get(':organizationId')
  registry(
    @Param('organizationId', new ZodValidationPipe(platformOrganizationIdParamSchema))
    organizationId: string,
  ): Promise<PlatformOrganizationRegistry> {
    return this.platform.registryOf(organizationId);
  }

  @Post(':organizationId/invitations')
  invite(
    @Param('organizationId', new ZodValidationPipe(platformOrganizationIdParamSchema))
    organizationId: string,
    @Body(new ZodValidationPipe(platformInvitationBodySchema)) body: PlatformInvitationBody,
  ): Promise<CreatedInvitationView> {
    return this.platform.invite(organizationId, body);
  }

  @Get(':organizationId/invitations/:invitationId/link')
  link(
    @Param('organizationId', new ZodValidationPipe(platformOrganizationIdParamSchema))
    organizationId: string,
    @Param('invitationId', new ZodValidationPipe(platformInvitationIdParamSchema))
    invitationId: string,
  ): Promise<InvitationLinkView> {
    return this.platform.invitationLink(organizationId, invitationId);
  }

  @Delete(':organizationId/invitations/:invitationId')
  @HttpCode(204)
  revoke(
    @Param('organizationId', new ZodValidationPipe(platformOrganizationIdParamSchema))
    organizationId: string,
    @Param('invitationId', new ZodValidationPipe(platformInvitationIdParamSchema))
    invitationId: string,
  ): Promise<void> {
    return this.platform.revokeInvitation(organizationId, invitationId);
  }

  // A password link for a person of the organization, an admin or a member: shown once.
  @Post(':organizationId/members/:memberId/password-link')
  memberPasswordLink(
    @Param('organizationId', new ZodValidationPipe(platformOrganizationIdParamSchema))
    organizationId: string,
    @Param('memberId', new ZodValidationPipe(platformMemberIdParamSchema))
    memberId: string,
  ): Promise<PasswordLinkView> {
    return this.platform.memberPasswordLink(organizationId, memberId);
  }
}

import { Injectable, Logger } from '@nestjs/common';
import { assertFound } from '../common/assert';
import { BuiltinPromptBlocksService } from '../custom-prompts/prompt-blocks/builtin-prompt-blocks.service';
import type {
  CreateBuiltinBlockBody,
  UpdateBuiltinBlockBody,
  BuiltinPromptBlockView,
} from '../custom-prompts/prompt-blocks/platform-prompt-blocks.types';
import { InvitationsService } from '../invitations/invitations.service';
import type { CreatedInvitationView, InvitationLinkView } from '../invitations/invitations.types';
import type { PlatformInvitationBody } from '../invitations/platform-invitations.types';
import { MembersService } from '../members/members.service';
import { TenantSettingsService } from '../tenant-settings/tenant-settings.service';
import { OrganizationsService } from '../organizations/organizations.service';
import type {
  CreateOrganizationBody,
  OrganizationView,
} from '../organizations/organizations.types';
import { PasswordLinksService } from '../password-links/password-links.service';
import { Transactions } from '../prisma/transactions';
import { TeamsService } from '../teams/teams.service';
import { UsersService } from '../users/users.service';
import { SuperAdminEmailTaken, SuperAdminNotFound } from './platform.errors';
import { PlatformMapper } from './platform.mapper';
import type {
  CreatedSuperAdminView,
  CreateSuperAdminBody,
  PlatformOrganizationRegistry,
  PlatformOrganizationSummary,
} from './platform.types';
import type { PasswordLinkView } from '../password-links/password-links.types';

// The platform's use cases (D35, D114), a super admin's: organizations created and listed, one's
// registry read — its people, teams and open invitations, never its work —, its people invited, and
// the super admins made, each with a password link to choose their password (D116).
// Each family answers its own rows; an organization the platform does not know is not found. Every
// write is logged, its ids and the email invited — never a link, which carries its token: the trail of
// what was done with the platform's token.
@Injectable()
export class PlatformService {
  private readonly logger = new Logger('PlatformService');

  constructor(
    private readonly organizations: OrganizationsService,
    private readonly tenantSettings: TenantSettingsService,
    private readonly members: MembersService,
    private readonly teams: TeamsService,
    private readonly invitations: InvitationsService,
    private readonly users: UsersService,
    private readonly passwordLinks: PasswordLinksService,
    private readonly builtinBlocks: BuiltinPromptBlocksService,
    private readonly mapper: PlatformMapper,
    private readonly transactions: Transactions,
  ) {}

  // An organization and its settings, in one unit of work (D119): never one without the other.
  async createOrganization(body: CreateOrganizationBody): Promise<OrganizationView> {
    const organization = await this.transactions.run(async () => {
      const made = await this.organizations.create(body);
      await this.tenantSettings.ensureFor(made.id);
      return made;
    });
    this.logger.log(`A super admin created the organization ${organization.id}`);
    return organization;
  }

  // A super admin: a user of their own, never an email that has an account, and the link
  // they choose their password with.
  async createSuperAdmin(body: CreateSuperAdminBody): Promise<CreatedSuperAdminView> {
    const superAdmin = assertFound(
      await this.users.createSuperAdmin(body),
      () => new SuperAdminEmailTaken(),
    );
    this.logger.log(`The platform made the super admin ${superAdmin.id}`);
    return { superAdmin, url: (await this.passwordLinks.issueFor(superAdmin.id)).url };
  }

  // Another password link for a super admin, replacing their open one: a forgotten password.
  async superAdminPasswordLink(userId: string): Promise<PasswordLinkView> {
    assertFound(await this.users.superAdminOf(userId), () => new SuperAdminNotFound(userId));
    this.logger.log(`The platform made a password link for the super admin ${userId}`);
    return this.passwordLinks.issueFor(userId);
  }

  // A super admin's password link for a person of an organization, an admin or a member,
  // logged without it.
  async memberPasswordLink(organizationId: string, memberId: string): Promise<PasswordLinkView> {
    await this.organizations.found(organizationId);
    const link = await this.passwordLinks.issueBySuperAdmin({ tenantId: organizationId }, memberId);
    this.logger.log(
      `A super admin made a password link for the member ${memberId} of the organization ${organizationId}`,
    );
    return link;
  }

  async listOrganizations(): Promise<PlatformOrganizationSummary[]> {
    const [organizations, roles, teams, invitations] = await Promise.all([
      this.organizations.list(),
      this.members.countByOrganizationAndRole(),
      this.teams.countByOrganization(),
      this.invitations.countOpenByOrganization(),
    ]);
    return organizations.map((organization) =>
      this.mapper.toSummary(organization, { roles, teams, invitations }),
    );
  }

  async registryOf(organizationId: string): Promise<PlatformOrganizationRegistry> {
    const organization = await this.organizations.found(organizationId);
    const [members, teams, invitations] = await Promise.all([
      this.members.list({ tenantId: organizationId }),
      this.teams.list({ tenantId: organizationId }),
      this.invitations.listOpen({ tenantId: organizationId }),
    ]);
    return this.mapper.toRegistry({ organization, members, teams, invitations });
  }

  async invite(
    organizationId: string,
    body: PlatformInvitationBody,
  ): Promise<CreatedInvitationView> {
    await this.organizations.found(organizationId);
    const created = await this.invitations.inviteForPlatform({ tenantId: organizationId }, body);
    this.logger.log(
      `A super admin invited ${body.email} into the organization ${organizationId} as ${body.organizationRole} (invitation ${created.invitation.id})`,
    );
    return created;
  }

  async invitationLink(organizationId: string, invitationId: string): Promise<InvitationLinkView> {
    return this.invitations.linkForPlatform({ tenantId: organizationId }, invitationId);
  }

  async revokeInvitation(organizationId: string, invitationId: string): Promise<void> {
    await this.invitations.revokeForPlatform({ tenantId: organizationId }, invitationId);
    this.logger.log(
      `A super admin revoked the invitation ${invitationId} of the organization ${organizationId}`,
    );
  }

  // The built-in blocks of the Prompt Studio: the custom prompts' rows, written by their module.
  listBuiltinBlocks(): Promise<BuiltinPromptBlockView[]> {
    return this.builtinBlocks.list();
  }

  async createBuiltinBlock(body: CreateBuiltinBlockBody): Promise<BuiltinPromptBlockView> {
    const block = await this.builtinBlocks.create(body);
    this.logger.log(`A super admin created the built-in block ${block.id}`);
    return block;
  }

  async updateBuiltinBlock(
    id: string,
    body: UpdateBuiltinBlockBody,
  ): Promise<BuiltinPromptBlockView> {
    const block = await this.builtinBlocks.update(id, body);
    this.logger.log(`A super admin changed the built-in block ${id}`);
    return block;
  }

  async deleteBuiltinBlock(id: string): Promise<void> {
    await this.builtinBlocks.delete(id);
    this.logger.log(`A super admin deleted the built-in block ${id}`);
  }
}

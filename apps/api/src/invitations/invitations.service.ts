import { Inject, Injectable } from '@nestjs/common';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { ENTITLEMENT_GIVER } from '../entitlements/entitlements.constants';
import { assertAffected, assertFound, assertNoRefusal, raise } from '../common/assert';
import { CryptoService } from '../common/crypto.service';
import type { DomainError } from '../common/domain-error';
import { APP_CONFIG } from '../config/app-config';
import type { AppConfig } from '../config/config.interface';
import type { CurrentMember } from '../members/members.interface';
import { ConnectorsService } from '../connectors/connectors.service';
import { MembersService } from '../members/members.service';
import { TeamsService } from '../teams/teams.service';
import { UsersService } from '../users/users.service';
import { Transactions } from '../prisma/transactions';
import { PeopleService } from '../people/people.service';
import { InvitationMapper } from './invitation.mapper';
import { InvitationRepository } from './invitation.repository';
import { INVITATION_TTL_MS, JOIN_PATH } from './invitations.constants';
import {
  InvitationLinkUnreadable,
  InvitationNotFound,
  InvitationNotOpen,
} from './invitations.errors';
import type {
  InvitationDraft,
  InvitationRecord,
  JoinedInvitation,
  SealedInvitation,
} from './invitations.interface';
import type {
  AcceptInvitationBody,
  CreateInvitationBody,
  JoinInvitationBody,
  LookupInvitationBody,
  AcceptedInvitationView,
  CreatedInvitationView,
  InvitationLinkView,
  InvitationOfferView,
  InvitationView,
} from './invitations.types';
import type { PlatformInvitationBody } from './platform-invitations.types';
import { SignInsService } from '../sign-ins/sign-ins.service';
import { AccountExists } from '../users/users.errors';
import type { OrganizationCount } from '../organizations/organizations.interface';
import { InvitationRulesUtils } from './utils/invitation-rules.utils';
import { InvitationTokenUtils } from './utils/invitation-token.utils';
import type { SignedInUser, TenantRef } from '../tenancy/tenancy.interface';
import type { SignInClient } from '../sign-ins/sign-ins.types';

// The invitations' use cases (D37, D42, D43): invite, list, copy a link, revoke, accept. Who may do
// each is the rule table's; an invitation the member may not see is not found, as one of another
// organization is (D40). The platform's too (D114): a super admin invites into an organization with
// no team and no inviter, reads its open invitations, and copies or revokes only its own.
@Injectable()
export class InvitationsService {
  constructor(
    private readonly invitations: InvitationRepository,
    private readonly rules: InvitationRulesUtils,
    private readonly tokens: InvitationTokenUtils,
    private readonly crypto: CryptoService,
    private readonly members: MembersService,
    private readonly teams: TeamsService,
    private readonly users: UsersService,
    private readonly mapper: InvitationMapper,
    private readonly transactions: Transactions,
    private readonly people: PeopleService,
    private readonly connectors: ConnectorsService,
    private readonly signIns: SignInsService,
    private readonly entitlements: EntitlementsService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async invite(inviter: CurrentMember, body: CreateInvitationBody): Promise<CreatedInvitationView> {
    assertNoRefusal(
      this.rules.inviteRefusal({
        inviter,
        body,
        teamOfOrganization: await this.teams.isOfOrganization(inviter, body.teamId ?? ''),
        invitee: await this.members.inviteeOf(inviter, body.email),
      }),
    );
    return this.issue(
      {
        organizationId: inviter.tenantId,
        email: body.email,
        organizationRole: body.organizationRole,
        teamId: body.teamId ?? null,
        teamRole: body.teamRole ?? null,
        invitedById: inviter.userId,
      },
      (open) => this.rules.alreadyInvitedOf(inviter, body.email, open),
    );
  }

  // A super admin invites into the organization (D114): whoever is not a member yet, as an admin or a
  // member of it, into no team, with no inviter.
  async inviteForPlatform(
    tenant: TenantRef,
    body: PlatformInvitationBody,
  ): Promise<CreatedInvitationView> {
    assertNoRefusal(
      this.rules.platformInviteRefusal({
        body,
        invitee: await this.members.inviteeOf(tenant, body.email),
      }),
    );
    return this.issue(
      {
        organizationId: tenant.tenantId,
        email: body.email,
        organizationRole: body.organizationRole,
        teamId: null,
        teamRole: null,
        invitedById: null,
      },
      (open) => this.rules.platformAlreadyInvitedOf(body.email, open),
    );
  }

  async list(viewer: CurrentMember): Promise<InvitationView[]> {
    const open = await this.invitations.listOpen(viewer, new Date());
    return open.filter((invitation) => this.rules.canSee(viewer, invitation));
  }

  // Every open invitation of the organization, whoever made it: the platform's registry (D114).
  async listOpen(tenant: TenantRef): Promise<InvitationView[]> {
    return this.invitations.listOpen(tenant, new Date());
  }

  async countOpenByOrganization(): Promise<OrganizationCount[]> {
    return this.invitations.countOpenByOrganization(new Date());
  }

  async link(viewer: CurrentMember, id: string): Promise<InvitationLinkView> {
    return this.linkOf(await this.visible(viewer, id));
  }

  // The link of an invitation the platform made (D114); an admin's is not found.
  async linkForPlatform(tenant: TenantRef, id: string): Promise<InvitationLinkView> {
    return this.linkOf(await this.platforms(tenant, id));
  }

  async revoke(viewer: CurrentMember, id: string): Promise<void> {
    await this.visible(viewer, id);
    assertAffected(
      await this.invitations.revoke(viewer, id, new Date()),
      () => new InvitationNotFound(),
    );
  }

  // Revokes an invitation the platform made (D114); an admin's is not found.
  async revokeForPlatform(tenant: TenantRef, id: string): Promise<void> {
    await this.platforms(tenant, id);
    assertAffected(
      await this.invitations.revoke(tenant, id, new Date()),
      () => new InvitationNotFound(),
    );
  }

  // What an open invitation offers, read by its link's token before the person signs in or joins
  // (D115): the token is the capability, as for accepting it.
  async lookup({ token }: LookupInvitationBody): Promise<InvitationOfferView> {
    const offer = assertFound(
      await this.invitations.findOfferByTokenHash(this.tokens.hashOf(token, this.config.tokenKey)),
      () => new InvitationNotFound(),
    );
    assertNoRefusal(this.rules.openRefusal({ invitation: offer, at: new Date() }));
    return this.mapper.toOffer(offer, await this.users.hasAccount(offer.email));
  }

  // A person with no account joins from the invitation's link (D115): with the name and the password
  // they chose, in one transaction, the person of the invitation's email, born online with their own
  // tenant (D199), the invitation accepted, its member and its team — an email that has an account
  // already is refused, and that person signs in to accept. The password is hashed before, so that no
  // transaction waits for scrypt. Then what the start gives every member, and their first sign-in.
  async join(
    { token, name, password }: JoinInvitationBody,
    client: SignInClient,
  ): Promise<JoinedInvitation> {
    const invitation = assertFound(
      await this.invitations.findByTokenHash(this.tokens.hashOf(token, this.config.tokenKey)),
      () => new InvitationNotFound(),
    );
    const at = new Date();
    assertNoRefusal(this.rules.openRefusal({ invitation, at }));
    assertNoRefusal(this.users.passwordRefusalOf(invitation.email, password));
    const passwordHash = await this.users.hashOf(password);
    const { userId, personal, memberId } = await this.transactions.run(async () => {
      const born = assertFound(
        await this.people.make(
          { email: invitation.email, name, passwordHash },
          ENTITLEMENT_GIVER.invitation,
        ),
        () => new AccountExists(),
      );
      return {
        userId: born.userId,
        personal: born.owner,
        memberId: await this.admit(invitation, born.userId, at),
      };
    });
    await this.connectors.welcome([personal, { tenantId: invitation.organizationId, memberId }]);
    return {
      accepted: this.acceptedOf(invitation),
      signIn: await this.signIns.begin(userId, client),
    };
  }

  // The user signed in accepts an invitation sent to their email, while it is open: in one
  // transaction, the invitation marked accepted, the member it makes and its team, each written by
  // its own family, and the user online (held already, left as it was given) — an accepted
  // invitation never lacks its membership, and one no longer open writes nothing. Then what the start gives every member (BootstrapService), so a new member has
  // their folder and connectors at once: each adds only what is missing, and a failure there is made
  // good by the next start. The user may be a member of no organization yet: one who signed in, then
  // opened their link (D115). A member of another organization is refused: one organization per
  // person (D62).
  async accept(
    user: SignedInUser,
    { token }: AcceptInvitationBody,
  ): Promise<AcceptedInvitationView> {
    const invitation = assertFound(
      await this.invitations.findByTokenHash(this.tokens.hashOf(token, this.config.tokenKey)),
      () => new InvitationNotFound(),
    );
    const at = new Date();
    assertNoRefusal(
      this.rules.acceptRefusal({
        invitation,
        email: await this.users.emailOf(user.userId),
        at,
        organizationId: (await this.members.currentOfUser(user.userId))?.tenantId ?? null,
      }),
    );
    const memberId = await this.transactions.run(() => this.accepted(invitation, user.userId, at));
    await this.connectors.welcome([{ tenantId: invitation.organizationId, memberId }]);
    return this.acceptedOf(invitation);
  }

  // Inside the unit of work of an acceptance by a user already there: what admits them, and the
  // user online. A person who joins was born online (D199).
  private async accepted(invitation: InvitationRecord, userId: string, at: Date): Promise<string> {
    const memberId = await this.admit(invitation, userId, at);
    await this.entitlements.give(userId, ENTITLEMENT_GIVER.invitation);
    return memberId;
  }

  // Inside the unit of work of a join or an acceptance: the invitation marked accepted while it is
  // open, the user's member with its role, its team with the team's role; the member's id.
  private async admit(invitation: InvitationRecord, userId: string, at: Date): Promise<string> {
    assertAffected(
      await this.invitations.markAccepted(invitation.id, at),
      () => new InvitationNotOpen(),
    );
    const admitted = await this.members.admit({
      tenantId: invitation.organizationId,
      userId,
      role: invitation.organizationRole,
    });
    for (const membership of this.mapper.toTeamMemberships(invitation, admitted)) {
      await this.teams.ensureMember(membership);
    }
    return admitted;
  }

  private acceptedOf({ organizationId, teamId }: InvitationRecord): AcceptedInvitationView {
    return { organizationId, teamId };
  }

  // The invitation written with a new token, its expiry 7 days on, and its link. A refusal of the open
  // one of its email says why on the failure path only: who can revoke it, to an inviter who may not
  // see it.
  private async issue(
    draft: InvitationDraft,
    alreadyInvited: (open: InvitationView | null) => DomainError,
  ): Promise<CreatedInvitationView> {
    const { token, hash } = this.tokens.issue(this.config.tokenKey);
    const at = new Date();
    const invitation =
      (await this.invitations.create(
        {
          organizationId: draft.organizationId,
          email: draft.email,
          organizationRole: draft.organizationRole,
          teamId: draft.teamId,
          teamRole: draft.teamRole,
          invitedById: draft.invitedById,
          tokenHash: hash,
          tokenEncrypted: this.crypto.encrypt(token),
          expiresAt: new Date(at.getTime() + INVITATION_TTL_MS),
        },
        at,
      )) ??
      raise(
        alreadyInvited(
          await this.invitations.findOpenOfEmail(
            { tenantId: draft.organizationId },
            draft.email,
            at,
          ),
        ),
      );
    return { invitation, url: this.urlOf(token) };
  }

  // An open invitation of the viewer's organization that they may see; any other is not found.
  private async visible(viewer: CurrentMember, id: string): Promise<SealedInvitation> {
    return this.openSealed(viewer, id, (view) => this.rules.canSee(viewer, view));
  }

  // An open invitation of the organization that the platform made (D114); any other is not found.
  private async platforms(tenant: TenantRef, id: string): Promise<SealedInvitation> {
    return this.openSealed(tenant, id, (view) => this.rules.isPlatforms(view));
  }

  private async openSealed(
    tenant: TenantRef,
    id: string,
    handles: (view: InvitationView) => boolean,
  ): Promise<SealedInvitation> {
    const found = await this.invitations.findOpenSealed(tenant, id, new Date());
    return assertFound(
      [found].find((sealed) => sealed !== null && handles(sealed.view)),
      () => new InvitationNotFound(),
    );
  }

  private linkOf({ tokenEncrypted }: SealedInvitation): InvitationLinkView {
    const token = assertFound(
      this.crypto.decrypt(tokenEncrypted),
      () => new InvitationLinkUnreadable(),
    );
    return { url: this.urlOf(token) };
  }

  private urlOf(token: string): string {
    return `${this.config.dashboardUrl}${JOIN_PATH}#${token}`;
  }
}

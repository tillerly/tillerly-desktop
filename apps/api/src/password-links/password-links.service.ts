import { Inject, Injectable } from '@nestjs/common';
import { assertAffected, assertFound, assertNoRefusal } from '../common/assert';
import { SecretTokenUtils } from '../common/utils/secret-token.utils';
import { APP_CONFIG } from '../config/app-config';
import type { AppConfig } from '../config/config.interface';
import { MemberNotFound } from '../members/members.errors';
import type { CurrentMember } from '../members/members.interface';
import { MembersService } from '../members/members.service';
import { Transactions } from '../prisma/transactions';
import type { IssuedSignIn } from '../sign-ins/sign-ins.interface';
import type { TenantRef } from '../tenancy/tenancy.interface';
import { SignInsService } from '../sign-ins/sign-ins.service';
import { UsersService } from '../users/users.service';
import { PasswordLinkRepository } from './password-link.repository';
import {
  PASSWORD_LINK_HASH_ENCODING,
  PASSWORD_LINK_TTL_MS,
  PASSWORD_PATH,
} from './password-links.constants';
import { PasswordLinkNotOpen } from './password-links.errors';
import type { OpenPasswordLink } from './password-links.interface';
import type {
  LookupPasswordLinkBody,
  UsePasswordLinkBody,
  PasswordLinkOfferView,
  PasswordLinkView,
} from './password-links.types';
import { PasswordLinkRulesUtils } from './utils/password-link-rules.utils';
import type { SignInClient } from '../sign-ins/sign-ins.types';

// The password links (D115): no email is sent, so whoever is above a person makes them
// one — an organization admin for a member of theirs, a super admin for anyone of an organization,
// the platform's token for a super admin. One use, 24 hours; a new one replaces the open one, and
// only its token's HMAC is kept, so its link is shown once. Using it sets the password, ends every
// sign-in of the person and begins one.
@Injectable()
export class PasswordLinksService {
  constructor(
    private readonly links: PasswordLinkRepository,
    private readonly rules: PasswordLinkRulesUtils,
    private readonly members: MembersService,
    private readonly users: UsersService,
    private readonly signIns: SignInsService,
    private readonly tokens: SecretTokenUtils,
    private readonly transactions: Transactions,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  // An organization admin's link for a member of theirs: not themselves, not a deactivated one; a
  // member of another organization is not found.
  async issueForMember(admin: CurrentMember, memberId: string): Promise<PasswordLinkView> {
    const member = assertFound(
      await this.members.accountOf(admin, memberId),
      () => new MemberNotFound(memberId),
    );
    assertNoRefusal(this.rules.memberRefusalOf({ admin, member }));
    return this.issueFor(member.userId);
  }

  // A super admin's link for a person of an organization: an admin or a member still there; a
  // member of another organization is not found.
  async issueBySuperAdmin(tenant: TenantRef, memberId: string): Promise<PasswordLinkView> {
    const member = assertFound(
      await this.members.accountOf(tenant, memberId),
      () => new MemberNotFound(memberId),
    );
    assertNoRefusal(this.rules.platformRefusalOf({ member }));
    return this.issueFor(member.userId);
  }

  // A link for the user, replacing the one they had: its page's URL, with the token after the #.
  async issueFor(userId: string): Promise<PasswordLinkView> {
    const token = this.tokens.newSecret();
    const at = new Date();
    await this.links.replace({
      userId,
      tokenHash: this.hashOf(token),
      at,
      expiresAt: new Date(at.getTime() + PASSWORD_LINK_TTL_MS),
    });
    return { url: `${this.config.dashboardUrl}${PASSWORD_PATH}#${token}` };
  }

  // Whose an open link is, read by its token: the token is the capability.
  async lookup({ token }: LookupPasswordLinkBody): Promise<PasswordLinkOfferView> {
    const { email } = await this.openOf(token, new Date());
    return { email };
  }

  // The link used: the password not the person's email, hashed before the unit of work; then, in one
  // transaction, the link of this token deleted while open — two uses at once set one password, and a
  // link replaced meanwhile is not this one's to use —, the password set
  // and every sign-in of the person ended. Then a sign-in of their own, for the browser that used it.
  async use({ token, password }: UsePasswordLinkBody, client: SignInClient): Promise<IssuedSignIn> {
    const at = new Date();
    const link = await this.openOf(token, at);
    await this.signIns.assertMayBegin(link.userId, client);
    assertNoRefusal(this.users.passwordRefusalOf(link.email, password));
    const passwordHash = await this.users.hashOf(password);
    await this.transactions.run(async () => {
      assertAffected(await this.links.use(this.hashOf(token), at), () => new PasswordLinkNotOpen());
      await this.users.setPasswordHash(link.userId, passwordHash);
      await this.signIns.endAllOf(link.userId);
    });
    return this.signIns.begin(link.userId, client);
  }

  // The person's open link deleted, if they have one: their deactivation. Joins the transaction open
  // in the call.
  async revokeOf(userId: string): Promise<void> {
    await this.links.deleteOf(userId);
  }

  private async openOf(token: string, at: Date): Promise<OpenPasswordLink> {
    return assertFound(
      await this.links.findOpen(this.hashOf(token), at),
      () => new PasswordLinkNotOpen(),
    );
  }

  private hashOf(token: string): string {
    return this.tokens.hashOf(token, this.config.tokenKey, PASSWORD_LINK_HASH_ENCODING);
  }
}

import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { assertNoRefusal } from '../common/assert';
import { IdentityRequestUtils } from '../common/utils/identity-request.utils';
import { Identity } from '../tenancy/identity.port';
import { tenantRouteParamsSchema } from '../tenants/tenants.validators';
import { ACCESS_LEVEL, ORGANIZATION_ONLY, SIGNED_IN_BY_TOKEN } from './members.constants';
import type { MemberAccess, MemberHolder } from './members.interface';
import { MembersService } from './members.service';
import type { AccessLevel } from './members.types';
import { MemberAccessUtils } from './utils/member-access.utils';

// Every route of the dashboard is a user's: the guard asks the identity adapter who is asking, then
// the members which member they are in the tenant the URL names — none on a route outside a tenant,
// the person's own (D174) —, keeps both on the request (@CurrentUserOf(), @CurrentMemberOf()), and admits the request at
// the route's level (D51): a member of a team in an organization, unless the route says
// @WithoutTeam() or @SignedInAsUser(); an organization's people never in a personal tenant
// (@OrganizationOnly()). A refusal answers NOT_SIGNED_IN (401), TENANT_NOT_FOUND (404), NOT_A_MEMBER,
// NOT_AN_ORGANIZATION or NOT_IN_A_TEAM (403). The routes of the Runner and of the agents carry their
// own token instead (@SignedInByToken()).
@Injectable()
export class MemberGuard implements CanActivate {
  constructor(
    private readonly identity: Identity,
    private readonly members: MembersService,
    private readonly access: MemberAccessUtils,
    private readonly reflector: Reflector,
    private readonly identities: IdentityRequestUtils,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean | undefined>(SIGNED_IN_BY_TOKEN, targets)) {
      return true;
    }
    const level =
      this.reflector.getAllAndOverride<AccessLevel | undefined>(ACCESS_LEVEL, targets) ?? 'team';
    const organizationOnly =
      this.reflector.getAllAndOverride<boolean | undefined>(ORGANIZATION_ONLY, targets) ?? false;
    const request = context.switchToHttp().getRequest<Request & MemberHolder>();
    const user = await this.identity.currentUser(this.identities.of(request.headers));
    const { tenantId } = tenantRouteParamsSchema.parse(request.params);
    const access = await this.accessIn(user.userId, tenantId);
    const member = access?.member ?? null;
    request.user = user;
    request.member = access?.member;
    request.entitlements = access?.entitlements;
    assertNoRefusal(
      this.access.refusalOf({
        level,
        member,
        tenantNamed: tenantId !== undefined,
        organizationOnly,
      }),
    );
    return true;
  }

  // The member a request acts as in the tenant its URL names; none on a route outside a tenant, the
  // person's own (D174).
  private accessIn(userId: string, tenantId: string | undefined): Promise<MemberAccess | null> {
    return tenantId === undefined ? Promise.resolve(null) : this.members.accessOf(userId, tenantId);
  }
}

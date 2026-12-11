import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { assertNoRefusal } from '../common/assert';
import { LocalInstanceUtils } from '../config/utils/local-instance.utils';
import { ACCESS_LEVEL } from '../members/members.constants';
import type { MemberHolder } from '../members/members.interface';
import type { AccessLevel } from '../members/members.types';
import { USER_KIND } from '../users/users.constants';
import { UsersService } from '../users/users.service';
import { ONLINE_ROUTE } from './entitlements.constants';
import { EntitlementsService } from './entitlements.service';
import type { Entitlement, OnlineCaller } from './entitlements.types';
import { OnlineAccessUtils } from './utils/online-access.utils';

// The phase 2 (D185), after MemberGuard, which has put on the request the user signed in, their
// member and their entitlements — read with the member in one statement —, and none of them on a route
// reached before a sign-in. A request of the phase 2 is one to a route of it (@Online()), or one acting
// in an organization, whatever its route — an organization's settings too: a
// person's own tenant is not the phase 2's, nor a route of the person's own (@SignedInAsUser(): who
// they are) unless it says it is (@Online(): their password). A super admin is never
// refused (OnlineAccessUtils' table). Any other request passes untouched.
@Injectable()
export class OnlineGuard implements CanActivate {
  // What the user holds: as read with their member; asked when the route acts as none — accepting an
  // invitation —, in one statement; nothing before a sign-in.
  private readonly heldBy: Record<OnlineCaller, (holder: MemberHolder) => Promise<Entitlement[]>> =
    {
      user: (holder) =>
        holder.entitlements === undefined
          ? this.entitlements.heldBy(holder.user?.userId ?? '')
          : Promise.resolve(holder.entitlements),
      beforeSignIn: () => Promise.resolve([]),
    };

  // Whether the user is a super admin: read only when it can change the answer.
  private readonly superAdmins: Record<`${boolean}`, (holder: MemberHolder) => Promise<boolean>> = {
    true: async (holder) =>
      (await this.users.kindOf(holder.user?.userId ?? '')) === USER_KIND.super_admin,
    false: () => Promise.resolve(false),
  };

  constructor(
    private readonly reflector: Reflector,
    private readonly users: UsersService,
    private readonly entitlements: EntitlementsService,
    private readonly access: OnlineAccessUtils,
    private readonly instance: LocalInstanceUtils,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const holder = context.switchToHttp().getRequest<Request & MemberHolder>();
    if (!this.isOfThePhaseTwo(context, holder)) {
      return true;
    }
    const caller: OnlineCaller = holder.user === undefined ? 'beforeSignIn' : 'user';
    const held = await this.heldBy[caller](holder);
    assertNoRefusal(
      this.access.refusalOf({
        caller,
        held,
        local: this.instance.isLocal(),
        superAdmin: await this.superAdmins[`${this.access.asksTheKind({ caller, held })}`](holder),
      }),
    );
    return true;
  }

  private isOfThePhaseTwo(context: ExecutionContext, holder: MemberHolder): boolean {
    const targets = [context.getHandler(), context.getClass()];
    return this.access.isOfThePhaseTwo({
      onlineRoute:
        this.reflector.getAllAndOverride<boolean | undefined>(ONLINE_ROUTE, targets) ?? false,
      level:
        this.reflector.getAllAndOverride<AccessLevel | undefined>(ACCESS_LEVEL, targets) ?? 'team',
      tenantKind: holder.member?.tenantKind ?? null,
    });
  }
}

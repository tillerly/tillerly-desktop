import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { assertFound } from '../common/assert';
import { IdentityRequestUtils } from '../common/utils/identity-request.utils';
import { Identity } from '../tenancy/identity.port';
import { UsersService } from '../users/users.service';
import { NotASuperAdmin } from './platform.errors';

// A super admin signed in, from the dashboard (D116): the identity port reads who the cookie is signed
// in as (a super admin has no desktop sign-in) — NOT_SIGNED_IN without one —, and anyone but a super admin is refused NOT_A_SUPER_ADMIN.
@Injectable()
export class SuperAdminSignInGuard implements CanActivate {
  constructor(
    private readonly identity: Identity,
    private readonly users: UsersService,
    private readonly identities: IdentityRequestUtils,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const { userId } = await this.identity.currentUser(this.identities.of(request.headers));
    assertFound(await this.users.superAdminOf(userId), () => new NotASuperAdmin());
    return true;
  }
}

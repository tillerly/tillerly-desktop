import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { assertFound, assertNoRefusal } from '../common/assert';
import { NotSignedIn } from './members.errors';
import type { MemberHolder } from './members.interface';
import { MemberRolesUtils } from './utils/member-roles.utils';

// A route only an organization admin calls (D41): it runs after the member guard, which read who is
// asking, and refuses anyone else 403 NOT_AN_ORGANIZATION_ADMIN.
@Injectable()
export class OrganizationAdminGuard implements CanActivate {
  constructor(private readonly roles: MemberRolesUtils) {}

  canActivate(context: ExecutionContext): boolean {
    const member = assertFound(
      context.switchToHttp().getRequest<MemberHolder>().member,
      () => new NotSignedIn(),
    );
    assertNoRefusal(this.roles.adminRefusal(member));
    return true;
  }
}

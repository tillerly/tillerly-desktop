import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import { assertFound } from '../common/assert';
import { NotSignedIn } from './members.errors';
import type { MemberHolder } from './members.interface';
import type { SignedInUser } from '../tenancy/tenancy.interface';

// The user the request is signed in as, which the member guard read before the route ran.
export const CurrentUserOf = createParamDecorator(
  (_data: undefined, context: ExecutionContext): SignedInUser =>
    assertFound(context.switchToHttp().getRequest<MemberHolder>().user, () => new NotSignedIn()),
);

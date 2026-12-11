import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import { assertFound } from '../common/assert';
import { NotSignedIn } from './members.errors';
import type { CurrentMember, MemberHolder } from './members.interface';

// The member the request is signed in as, which the member guard read before the route ran.
export const CurrentMemberOf = createParamDecorator(
  (_data: undefined, context: ExecutionContext): CurrentMember =>
    assertFound(context.switchToHttp().getRequest<MemberHolder>().member, () => new NotSignedIn()),
);

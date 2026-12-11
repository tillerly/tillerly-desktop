import { Controller, Get } from '@nestjs/common';
import { CurrentUserOf } from './current-user.decorator';
import { MembersService } from './members.service';
import { SignedInAsUser } from './signed-in-as-user.decorator';
import type { SignedInUser } from '../tenancy/tenancy.interface';
import type { MeView } from './members.types';

// Who is asking (D52): the dashboard reads the roles from it, and hides what a role cannot do; the
// API still refuses it. A person of no organization yet is answered too, with no member.
@Controller('me')
@SignedInAsUser()
export class MeController {
  constructor(private readonly members: MembersService) {}

  @Get()
  me(@CurrentUserOf() user: SignedInUser): Promise<MeView> {
    return this.members.me(user);
  }
}

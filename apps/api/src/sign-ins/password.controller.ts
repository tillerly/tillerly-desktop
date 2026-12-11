import { Body, Controller, HttpCode, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { IdentityRequestUtils } from '../common/utils/identity-request.utils';
import { CurrentUserOf } from '../members/current-user.decorator';
import { SignedInAsUser } from '../members/signed-in-as-user.decorator';
import { ClientAddressUtils } from '../rate-limit/utils/client-address.utils';
import type { SignedInUser } from '../tenancy/tenancy.interface';
import { Online } from '../entitlements/online.decorator';
import { SignInsService } from './sign-ins.service';
import type { ChangePasswordBody } from './sign-ins.types';
import { changePasswordBodySchema } from './sign-ins.validators';

// A signed-in person changes their own password: a member or a super admin. A route of
// the phase 2: the person of a machine has no password, so a user
// without `online` is refused; a super admin, who holds no entitlement, is not (OnlineAccessUtils).
@Controller('me/password')
@SignedInAsUser()
@Online()
export class PasswordController {
  constructor(
    private readonly signIns: SignInsService,
    private readonly clients: ClientAddressUtils,
    private readonly identities: IdentityRequestUtils,
  ) {}

  @Post()
  @HttpCode(204)
  change(
    @Body(new ZodValidationPipe(changePasswordBodySchema)) body: ChangePasswordBody,
    @CurrentUserOf() user: SignedInUser,
    @Req() request: Request,
  ): Promise<void> {
    return this.signIns.changePassword(
      user,
      this.identities.of(request.headers),
      body,
      this.clients.addressOf(request),
    );
  }
}

import { Body, Controller, Param, Post, UseGuards } from '@nestjs/common';
import { PLATFORM_PATH } from '../common/platform.constants';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { SignedInByToken } from '../members/signed-in-by-token.decorator';
import type { CreatedSuperAdminView, CreateSuperAdminBody } from './platform.types';
import { PlatformService } from './platform.service';
import { PlatformTokenGuard } from './platform-token.guard';
import { createSuperAdminBodySchema, platformSuperAdminIdParamSchema } from './platform.validators';
import type { PasswordLinkView } from '../password-links/password-links.types';

// The super admins (D116): made with the platform's token only, from the server — never from the
// control panel —, each answered with the password link they choose their password with.
@Controller(`${PLATFORM_PATH}/super-admins`)
@SignedInByToken()
@UseGuards(PlatformTokenGuard)
export class SuperAdminsController {
  constructor(private readonly platform: PlatformService) {}

  @Post()
  create(
    @Body(new ZodValidationPipe(createSuperAdminBodySchema)) body: CreateSuperAdminBody,
  ): Promise<CreatedSuperAdminView> {
    return this.platform.createSuperAdmin(body);
  }

  @Post(':id/password-link')
  passwordLink(
    @Param('id', new ZodValidationPipe(platformSuperAdminIdParamSchema)) id: string,
  ): Promise<PasswordLinkView> {
    return this.platform.superAdminPasswordLink(id);
  }
}

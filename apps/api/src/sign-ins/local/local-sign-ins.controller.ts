import { Body, Controller, HttpCode, Inject, Post, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { APP_CONFIG } from '../../config/app-config';
import type { AppConfig } from '../../config/config.interface';
import { BeforeSignIn } from '../../members/before-sign-in.decorator';
import { ClientAddressUtils } from '../../rate-limit/utils/client-address.utils';
import type { SignInClient } from '../sign-ins.types';
import { SignInAnswerUtils } from '../utils/sign-in-answer.utils';
import { DesktopClientOf } from './desktop-client.decorator';
import { LocalInstanceGuard } from './local-instance.guard';
import { LOCAL_SIGN_IN_PATH } from './local-sign-ins.constants';
import { LocalSignInsService } from './local-sign-ins.service';
import type { LocalSignInBody } from './local-sign-ins.types';
import { localSignInBodySchema } from './local-sign-ins.validators';

// The sign-in with no password on a person's machine (D185): POST /api/sign-ins/local, from
// Tillerly Desktop's main process only, the local secret in its body; 204, the sign-in's token in the
// Tillerly-Sign-In-Token header, as every desktop sign-in (D175). 404 LOCAL_SIGN_IN_NOT_FOUND on a
// hosted API, before its body or its headers are read (LocalInstanceGuard).
@Controller(LOCAL_SIGN_IN_PATH)
@UseGuards(LocalInstanceGuard)
export class LocalSignInsController {
  constructor(
    private readonly signIns: LocalSignInsService,
    private readonly clients: ClientAddressUtils,
    private readonly answers: SignInAnswerUtils,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  @Post()
  @HttpCode(204)
  @BeforeSignIn()
  async signIn(
    @Body(new ZodValidationPipe(localSignInBodySchema)) body: LocalSignInBody,
    @DesktopClientOf() client: SignInClient,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const issued = await this.signIns.signIn(body, this.clients.addressOf(request), client);
    this.answers.begun(response, issued, this.config.signInCookie);
  }
}

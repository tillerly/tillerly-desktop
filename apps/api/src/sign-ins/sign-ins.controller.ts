import { Body, Controller, Delete, HttpCode, Inject, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { IdentityRequestUtils } from '../common/utils/identity-request.utils';
import { APP_CONFIG } from '../config/app-config';
import type { AppConfig } from '../config/config.interface';
import { BeforeSignIn } from '../members/before-sign-in.decorator';
import { SignedInAsUser } from '../members/signed-in-as-user.decorator';
import { ClientAddressUtils } from '../rate-limit/utils/client-address.utils';
import { SignInClientOf } from './sign-in-client.decorator';
import { SIGN_IN_PATH } from './sign-ins.constants';
import { SignInsService } from './sign-ins.service';
import type { SignInBody, SignInClient } from './sign-ins.types';
import { signInBodySchema } from './sign-ins.validators';
import { SignInAnswerUtils } from './utils/sign-in-answer.utils';
import { Online } from '../entitlements/online.decorator';

// Signing in and out (D115, D175): the sign-in's token travels only in its cookie — a browser's — or in
// the `Tillerly-Sign-In-Token` header — Tillerly Desktop's —, never in a body.
@Controller(SIGN_IN_PATH)
export class SignInsController {
  constructor(
    private readonly signIns: SignInsService,
    private readonly clients: ClientAddressUtils,
    private readonly answers: SignInAnswerUtils,
    private readonly identities: IdentityRequestUtils,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  @Post()
  @HttpCode(204)
  @BeforeSignIn()
  // The sign-in with a password is the phase 2's (D185): refused by an API that has a local
  // secret, where the application signs the person in by itself (POST /api/sign-ins/local).
  @Online()
  async signIn(
    @Body(new ZodValidationPipe(signInBodySchema)) body: SignInBody,
    @SignInClientOf() client: SignInClient,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const issued = await this.signIns.signIn(body, this.clients.addressOf(request), client);
    this.answers.begun(response, issued, this.config.signInCookie);
  }

  @Delete()
  @HttpCode(204)
  @SignedInAsUser()
  async signOut(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const kind = await this.signIns.signOut(this.identities.of(request.headers));
    this.answers.ended(response, kind, this.config.signInCookie);
  }
}

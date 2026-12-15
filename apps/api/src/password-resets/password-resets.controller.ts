import { Body, Controller, HttpCode, Inject, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { AfterAnswerUtils } from '../common/utils/after-answer.utils';
import { APP_CONFIG } from '../config/app-config';
import type { AppConfig } from '../config/config.interface';
import { BeforeSignIn } from '../members/before-sign-in.decorator';
import { SignInClientOf } from '../sign-ins/sign-in-client.decorator';
import type { SignInClient } from '../sign-ins/sign-ins.types';
import { SignInAnswerUtils } from '../sign-ins/utils/sign-in-answer.utils';
import { PASSWORD_RESET_ROUTES, PASSWORD_RESETS_PATH } from './password-resets.constants';
import { PasswordResetsService } from './password-resets.service';
import type { PasswordResetBody, UsePasswordResetBody } from './password-resets.types';
import { passwordResetBodySchema, usePasswordResetBodySchema } from './password-resets.validators';
import { Online } from '../entitlements/online.decorator';

// A password forgotten, before any sign-in: the tight throttler counts each call by its
// address (D97), the codes sent by their email.
// A route of the phase 2 with no user yet (D185): refused by an API that has a local secret.
@Online()
@Controller(PASSWORD_RESETS_PATH)
export class PasswordResetsController {
  constructor(
    private readonly resets: PasswordResetsService,
    private readonly answers: SignInAnswerUtils,
    private readonly afterAnswer: AfterAnswerUtils,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  // 202 and no body at once, whatever the email: its email is sent after the answer.
  @Post()
  @HttpCode(202)
  @BeforeSignIn()
  ask(
    @Body(new ZodValidationPipe(passwordResetBodySchema)) body: PasswordResetBody,
    @Res({ passthrough: true }) response: Response,
  ): void {
    this.afterAnswer.run(response, this.resets.ask(body));
  }

  // The new password set, the person signed in: the sign-in's token in its cookie, or in Tillerly
  // Desktop's header.
  @Post(PASSWORD_RESET_ROUTES.use)
  @HttpCode(200)
  @BeforeSignIn()
  async use(
    @Body(new ZodValidationPipe(usePasswordResetBodySchema)) body: UsePasswordResetBody,
    @SignInClientOf() client: SignInClient,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const signIn = await this.resets.use(body, client);
    this.answers.begun(response, signIn, this.config.signInCookie);
  }
}

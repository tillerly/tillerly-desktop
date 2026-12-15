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
import { REGISTRATION_ROUTES, REGISTRATIONS_PATH } from './registrations.constants';
import { RegistrationsService } from './registrations.service';
import type {
  RegistrationBody,
  VerifiedRegistrationView,
  VerifyRegistrationBody,
} from './registrations.types';
import { registrationBodySchema, verifyRegistrationBodySchema } from './registrations.validators';
import { Online } from '../entitlements/online.decorator';

// A person registers (D174), before any sign-in: the tight throttler counts each call by
// its address (D97), the codes sent by their email.
// A route of the phase 2 with no user yet (D185): refused by an API that has a local secret.
@Online()
@Controller(REGISTRATIONS_PATH)
export class RegistrationsController {
  constructor(
    private readonly registrations: RegistrationsService,
    private readonly answers: SignInAnswerUtils,
    private readonly afterAnswer: AfterAnswerUtils,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  // 202 and no body at once, whether the email has an account or not: its email is sent after
  // the answer.
  @Post()
  @HttpCode(202)
  @BeforeSignIn()
  register(
    @Body(new ZodValidationPipe(registrationBodySchema)) body: RegistrationBody,
    @Res({ passthrough: true }) response: Response,
  ): void {
    this.afterAnswer.run(response, this.registrations.register(body));
  }

  // The person is signed in: the sign-in's token in its cookie, or in Tillerly Desktop's header.
  @Post(REGISTRATION_ROUTES.verify)
  @HttpCode(200)
  @BeforeSignIn()
  async verify(
    @Body(new ZodValidationPipe(verifyRegistrationBodySchema)) body: VerifyRegistrationBody,
    @SignInClientOf() client: SignInClient,
    @Res({ passthrough: true }) response: Response,
  ): Promise<VerifiedRegistrationView> {
    const { view, signIn } = await this.registrations.verify(body, client);
    this.answers.begun(response, signIn, this.config.signInCookie);
    return view;
  }
}

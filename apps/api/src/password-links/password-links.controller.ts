import { Body, Controller, HttpCode, Inject, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { APP_CONFIG } from '../config/app-config';
import type { AppConfig } from '../config/config.interface';
import { BeforeSignIn } from '../members/before-sign-in.decorator';
import { SignInClientOf } from '../sign-ins/sign-in-client.decorator';
import type { SignInClient } from '../sign-ins/sign-ins.types';
import { SignInAnswerUtils } from '../sign-ins/utils/sign-in-answer.utils';
import { PasswordLinksService } from './password-links.service';
import type {
  LookupPasswordLinkBody,
  UsePasswordLinkBody,
  PasswordLinkOfferView,
} from './password-links.types';
import {
  lookupPasswordLinkBodySchema,
  usePasswordLinkBodySchema,
} from './password-links.validators';
import { Online } from '../entitlements/online.decorator';
import { PASSWORD_LINK_ROUTES, PASSWORD_LINKS_PATH } from './password-links.constants';

// A password link's page: its token alone reads whose it is and sets the password, before the
// person signs in. POSTs: the token travels in the body, never in a URL a server would log. Routes of the
// phase 2 with no user yet (D185): refused by an API that has a local secret.
@Online()
@Controller(PASSWORD_LINKS_PATH)
export class PasswordLinksController {
  constructor(
    private readonly links: PasswordLinksService,
    private readonly answers: SignInAnswerUtils,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  @Post(PASSWORD_LINK_ROUTES.lookup)
  @HttpCode(200)
  @BeforeSignIn()
  lookup(
    @Body(new ZodValidationPipe(lookupPasswordLinkBodySchema)) body: LookupPasswordLinkBody,
  ): Promise<PasswordLinkOfferView> {
    return this.links.lookup(body);
  }

  // The password set and the person signed in: the sign-in's token in its cookie, or in Tillerly
  // Desktop's header.
  @Post(PASSWORD_LINK_ROUTES.use)
  @HttpCode(204)
  @BeforeSignIn()
  async use(
    @Body(new ZodValidationPipe(usePasswordLinkBodySchema)) body: UsePasswordLinkBody,
    @SignInClientOf() client: SignInClient,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const signIn = await this.links.use(body, client);
    this.answers.begun(response, signIn, this.config.signInCookie);
  }
}

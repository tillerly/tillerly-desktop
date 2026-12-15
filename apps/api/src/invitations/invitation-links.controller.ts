import { Body, Controller, HttpCode, Inject, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { APP_CONFIG } from '../config/app-config';
import type { AppConfig } from '../config/config.interface';
import { BeforeSignIn } from '../members/before-sign-in.decorator';
import { CurrentUserOf } from '../members/current-user.decorator';
import { SignedInAsUser } from '../members/signed-in-as-user.decorator';
import { SignInClientOf } from '../sign-ins/sign-in-client.decorator';
import type { SignInClient } from '../sign-ins/sign-ins.types';
import { SignInAnswerUtils } from '../sign-ins/utils/sign-in-answer.utils';
import type { SignedInUser } from '../tenancy/tenancy.interface';
import { InvitationsService } from './invitations.service';
import type {
  AcceptInvitationBody,
  AcceptedInvitationView,
  JoinInvitationBody,
  InvitationOfferView,
  LookupInvitationBody,
} from './invitations.types';
import {
  acceptInvitationBodySchema,
  joinInvitationBodySchema,
  lookupInvitationBodySchema,
} from './invitations.validators';
import { Online } from '../entitlements/online.decorator';
import { INVITATION_ROUTES, INVITATIONS_PATH } from './invitations.constants';

// An invitation's link (D42, D115): its token alone reads what it offers and lets a person with no
// account join; accepting it is any user's, who becomes a member by it. A user's, never a tenant's:
// these routes stay at /api/invitations only, apart from the organization's own. Routes of the
// phase 2 (D185): reading and joining refused by an API that has a local secret, accepting to a
// user without `online`.
@Online()
@Controller(INVITATIONS_PATH)
export class InvitationLinksController {
  constructor(
    private readonly invitations: InvitationsService,
    private readonly answers: SignInAnswerUtils,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  // A POST, not a GET: the token travels in the body, never in a URL a server would log.
  @Post(INVITATION_ROUTES.lookup)
  @HttpCode(200)
  @BeforeSignIn()
  lookup(
    @Body(new ZodValidationPipe(lookupInvitationBodySchema)) body: LookupInvitationBody,
  ): Promise<InvitationOfferView> {
    return this.invitations.lookup(body);
  }

  // The person joins and is signed in: the sign-in's token in its cookie, or in Tillerly Desktop's
  // header.
  @Post(INVITATION_ROUTES.join)
  @HttpCode(200)
  @BeforeSignIn()
  async join(
    @Body(new ZodValidationPipe(joinInvitationBodySchema)) body: JoinInvitationBody,
    @SignInClientOf() client: SignInClient,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AcceptedInvitationView> {
    const { accepted, signIn } = await this.invitations.join(body, client);
    this.answers.begun(response, signIn, this.config.signInCookie);
    return accepted;
  }

  @Post(INVITATION_ROUTES.accept)
  @HttpCode(200)
  @SignedInAsUser()
  accept(
    @Body(new ZodValidationPipe(acceptInvitationBodySchema)) body: AcceptInvitationBody,
    @CurrentUserOf() user: SignedInUser,
  ): Promise<AcceptedInvitationView> {
    return this.invitations.accept(user, body);
  }
}

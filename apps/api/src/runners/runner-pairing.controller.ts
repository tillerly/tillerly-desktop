import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { SignedInByToken } from '../members/signed-in-by-token.decorator';
import { TokenlessRoute } from '../rate-limit/tokenless-route.decorator';
import { RunnersService } from './runners.service';
import type {
  ClaimPairingBody,
  PairingClaimAnswer,
  PairingRequestAnswer,
  RequestPairingBody,
} from '@tillerly/runner/protocol/runners/runners.types';
import {
  claimPairingBodySchema,
  requestPairingBodySchema,
} from '@tillerly/runner/protocol/runners/runners.validators';
import {
  RUNNER_PATH,
  RUNNER_ROUTES,
} from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';

// A Runner not paired yet (D75): it asks to be paired, prints the code and the link it is given, and
// asks with its secret until its member approved the code. The routes under /api/runner without a
// Runner's token: the local access policy admits them without one; the code is approved by a member
// signed in to the dashboard, and the secret proves the asking Runner is the one that printed it.
// Reached by anyone who reaches the service: the tight throttler counts them (D97).
@Controller(`${RUNNER_PATH}/${RUNNER_ROUTES.pairings}`)
@SignedInByToken()
@TokenlessRoute()
export class RunnerPairingController {
  constructor(private readonly runners: RunnersService) {}

  @Post()
  request(
    @Body(new ZodValidationPipe(requestPairingBodySchema)) body: RequestPairingBody,
  ): Promise<PairingRequestAnswer> {
    return this.runners.requestPairing(body);
  }

  @Post(RUNNER_ROUTES.claim)
  @HttpCode(200)
  claim(
    @Body(new ZodValidationPipe(claimPairingBodySchema)) body: ClaimPairingBody,
  ): Promise<PairingClaimAnswer> {
    return this.runners.claimPairing(body);
  }
}

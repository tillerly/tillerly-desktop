import { Body, Controller, Delete, Get, HttpCode, Param, Put } from '@nestjs/common';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { CurrentUserOf } from '../members/current-user.decorator';
import { SignedInAsUser } from '../members/signed-in-as-user.decorator';
import type { SignedInUser } from '../tenancy/tenancy.interface';
import { RunnersService } from './runners.service';
import type {
  PairingCodeParams,
  PairRunnerBody,
  MyRunnerView,
  PairingRequestView,
} from './runners.types';
import { pairingCodeParamsSchema, pairRunnerBodySchema } from './runners.validators';
import { MY_RUNNER, RUNNERS_PATH } from './runners.constants';

// Settings › This machine: the person's own Runner (D54, D175). A Runner is no tenant's: these
// routes are out of the tenant's mount, at /api/runners only, read for the person signed in — the same
// Runner in every tenant of theirs. A person sees and changes only theirs.
@Controller(RUNNERS_PATH)
@SignedInAsUser()
export class RunnersController {
  constructor(private readonly runners: RunnersService) {}

  @Get(MY_RUNNER)
  mine(@CurrentUserOf() user: SignedInUser): Promise<MyRunnerView> {
    return this.runners.mine(user);
  }

  // The Runner asking with a code, named before Pair with this code (D77): read only.
  @Get('pairings/:code')
  pairing(
    @Param(new ZodValidationPipe(pairingCodeParamsSchema)) params: PairingCodeParams,
  ): Promise<PairingRequestView> {
    return this.runners.pairingOf(params);
  }

  // Pair with this code: the code a Runner printed makes it the person's (D75); `replace` revokes the one
  // of their other machine, else a pairing while it is paired is refused RUNNER_ON_ANOTHER_MACHINE.
  @Put(MY_RUNNER)
  pair(
    @CurrentUserOf() user: SignedInUser,
    @Body(new ZodValidationPipe(pairRunnerBodySchema)) body: PairRunnerBody,
  ): Promise<MyRunnerView> {
    return this.runners.pair(user, body);
  }

  // Revoke: its sessions stop, and the Runner forgets its token at its next request.
  @Delete(MY_RUNNER)
  @HttpCode(204)
  revoke(@CurrentUserOf() user: SignedInUser): Promise<void> {
    return this.runners.revoke(user);
  }
}

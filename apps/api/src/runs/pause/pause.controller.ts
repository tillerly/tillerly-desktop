import { Body, Controller, Put } from '@nestjs/common';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { CurrentUserOf } from '../../members/current-user.decorator';
import { SignedInAsUser } from '../../members/signed-in-as-user.decorator';
import type { MyRunnerView } from '../../runners/runners.types';
import type { SignedInUser } from '../../tenancy/tenancy.interface';
import { PAUSE_PATH } from './pause.constants';
import { PauseService } from './pause.service';
import type { PauseBody } from './pause.types';
import { pauseBodySchema } from './pause.validators';

// Pause, Resume and Stop now (D204): the person's own, the same in every tenant of theirs, so out of
// the tenant's mount. Answered with their machine as it is now.
@Controller(PAUSE_PATH)
@SignedInAsUser()
export class PauseController {
  constructor(private readonly pauses: PauseService) {}

  @Put()
  choose(
    @CurrentUserOf() user: SignedInUser,
    @Body(new ZodValidationPipe(pauseBodySchema)) body: PauseBody,
  ): Promise<MyRunnerView> {
    return this.pauses.choose(user, body);
  }
}

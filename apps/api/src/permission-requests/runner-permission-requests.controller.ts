import { Body, Controller, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import type { PermissionAsked } from '@tillerly/runner/protocol/policies/policies.types';
import { permissionAskedSchema } from '@tillerly/runner/protocol/policies/policies.validators';
import {
  RUN_REPORTS,
  RUNNER_PATH,
  RUNNER_ROUTES,
} from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { SignedInByToken } from '../members/signed-in-by-token.decorator';
import { CurrentRunnerOf } from '../runners/current-runner.decorator';
import { RunnerTokenGuard } from '../runners/runner-token.guard';
import type { PairedRunnerRef } from '../runners/runners.interface';
import { PermissionRequestsService } from './permission-requests.service';
import { permissionRunIdParamSchema } from './permission-requests.validators';

// A Permission request of a run, as the Runner posts it through its outbox (D154), under
// /api/runner as the run's other reports: admitted with the token of a paired Runner not revoked
// (RunnerTokenGuard), for a run its member's Runner holds.
@Controller(RUNNER_PATH)
@SignedInByToken()
@UseGuards(RunnerTokenGuard)
export class RunnerPermissionRequestsController {
  constructor(private readonly requests: PermissionRequestsService) {}

  @Post(`${RUNNER_ROUTES.runs}/:id/${RUN_REPORTS.permissions}`)
  @HttpCode(204)
  asked(
    @CurrentRunnerOf() runner: PairedRunnerRef,
    @Param('id', new ZodValidationPipe(permissionRunIdParamSchema)) id: string,
    @Body(new ZodValidationPipe(permissionAskedSchema)) body: PermissionAsked,
  ): Promise<void> {
    return this.requests.ask(runner, id, body);
  }
}

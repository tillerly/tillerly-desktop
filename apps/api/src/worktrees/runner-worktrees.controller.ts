import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { SignedInByToken } from '../members/signed-in-by-token.decorator';
import { CurrentRunnerOf } from '../runners/current-runner.decorator';
import { RunnerTokenGuard } from '../runners/runner-token.guard';
import type { PairedRunnerRef } from '../runners/runners.interface';
import type { RunnerWorktreesBody } from '@tillerly/runner/protocol/worktrees/worktrees.types';
import { WorktreesService } from './worktrees.service';
import { runnerWorktreesBodySchema } from '@tillerly/runner/protocol/worktrees/worktrees.validators';
import {
  RUNNER_PATH,
  RUNNER_ROUTES,
} from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';

// The Runner's report of its worktrees, under /api/runner as its other reports: admitted with the
// token of a paired Runner not revoked (RunnerTokenGuard), for every member of the person it is
// paired to (D175).
@Controller(RUNNER_PATH)
@SignedInByToken()
@UseGuards(RunnerTokenGuard)
export class RunnerWorktreesController {
  constructor(private readonly worktrees: WorktreesService) {}

  @Post(RUNNER_ROUTES.worktrees)
  @HttpCode(204)
  reported(
    @CurrentRunnerOf() runner: PairedRunnerRef,
    @Body(new ZodValidationPipe(runnerWorktreesBodySchema)) body: RunnerWorktreesBody,
  ): Promise<void> {
    return this.worktrees.reported(runner, body);
  }
}

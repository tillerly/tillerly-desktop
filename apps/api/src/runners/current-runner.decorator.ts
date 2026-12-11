import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import { assertFound } from '../common/assert';
import { RunnerNotPaired } from './runners.errors';
import type { PairedRunnerRef, RunnerHolder } from './runners.interface';

// The Runner a request comes from, which RunnerTokenGuard read before the route ran.
export const CurrentRunnerOf = createParamDecorator(
  (_data: undefined, context: ExecutionContext): PairedRunnerRef =>
    assertFound(
      context.switchToHttp().getRequest<RunnerHolder>().runner,
      () => new RunnerNotPaired(),
    ),
);

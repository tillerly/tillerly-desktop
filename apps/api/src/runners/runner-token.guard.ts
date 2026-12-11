import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { assertFound } from '../common/assert';
import { RunnersService } from './runners.service';
import { RunnerNotPaired } from './runners.errors';
import type { RunnerHolder } from './runners.interface';
import { BearerUtils } from '../common/utils/bearer.utils';
import { AuthFailuresService } from '../rate-limit/auth-failures.service';
import { FAILURE_KINDS } from '../rate-limit/rate-limit.constants';
import { ClientAddressUtils } from '../rate-limit/utils/client-address.utils';

// The routes of a Runner (/api/runner, but its pairing): the token it sends names it, looked up by its
// hash at every request, so that a revocation holds at once. The local access policy already
// refused a request without a Bearer; this refuses one whose Runner is not paired, or revoked, and
// counts it against the client's address (D97): past its failures, refused 429. A right token passes.
@Injectable()
export class RunnerTokenGuard implements CanActivate {
  constructor(
    private readonly runners: RunnersService,
    private readonly bearer: BearerUtils,
    private readonly failures: AuthFailuresService,
    private readonly clients: ClientAddressUtils,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request & RunnerHolder>();
    const key = this.clients.failureKeyOf(request, FAILURE_KINDS.runnerToken);
    request.runner = await this.failures.counting(key, () =>
      this.runners.authenticate(
        assertFound(
          this.bearer.tokenOf(request.headers.authorization),
          () => new RunnerNotPaired(),
        ),
      ),
    );
    return true;
  }
}

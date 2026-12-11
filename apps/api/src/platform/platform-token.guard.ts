import { Inject, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { assertNoRefusal } from '../common/assert';
import { BearerUtils } from '../common/utils/bearer.utils';
import { APP_CONFIG } from '../config/app-config';
import type { AppConfig } from '../config/config.interface';
import { AuthFailuresService } from '../rate-limit/auth-failures.service';
import { FAILURE_KINDS } from '../rate-limit/rate-limit.constants';
import { ClientAddressUtils } from '../rate-limit/utils/client-address.utils';
import { PlatformTokenUtils } from './utils/platform-token.utils';

// The platform's token (D114): the super admins' routes alone, and the control panel's when a bearer
// is sent (PlatformAccessGuard). The local access policy admits a bearer from the server only, and from
// the server none but a bearer; from the dashboard, with no bearer, this refuses it. A token that is not
// the platform's, or none, is counted against the client's address (D97): past its failures, refused
// 429. The right token passes.
@Injectable()
export class PlatformTokenGuard implements CanActivate {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly tokens: PlatformTokenUtils,
    private readonly bearer: BearerUtils,
    private readonly failures: AuthFailuresService,
    private readonly clients: ClientAddressUtils,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const key = this.clients.failureKeyOf(request, FAILURE_KINDS.platformToken);
    await this.failures.counting(key, async () =>
      assertNoRefusal(
        this.tokens.refusalOf(this.bearer.tokenOf(request.headers.authorization), this.config),
      ),
    );
    return true;
  }
}

import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { PlatformCaller } from './platform.types';
import { PlatformTokenGuard } from './platform-token.guard';
import { SuperAdminSignInGuard } from './super-admin-sign-in.guard';
import { PlatformCallerUtils } from './utils/platform-caller.utils';

// The control panel's routes (D116): the platform's token from the server, as D114, or a super
// admin's sign-in from the dashboard — each caller checked by its own guard.
@Injectable()
export class PlatformAccessGuard implements CanActivate {
  private readonly checks: Record<PlatformCaller, PlatformTokenGuard | SuperAdminSignInGuard>;

  constructor(
    token: PlatformTokenGuard,
    signIn: SuperAdminSignInGuard,
    private readonly callers: PlatformCallerUtils,
  ) {
    this.checks = { token, signIn };
  }

  canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    return this.checks[this.callers.callerOf(request.headers.authorization)].canActivate(context);
  }
}

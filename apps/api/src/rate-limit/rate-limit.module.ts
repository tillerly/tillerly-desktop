import { Global, Module } from '@nestjs/common';
import { CodeSendsService } from './code-sends.service';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { ThrottlerModule, type ThrottlerModuleOptions } from '@nestjs/throttler';
import { APP_CONFIG } from '../config/app-config';
import type { Request } from 'express';
import type { AppConfig } from '../config/config.interface';
import { AuthFailuresService } from './auth-failures.service';
import {
  RATE_LIMITED_MESSAGE,
  RATE_WINDOW_MS,
  THROTTLERS,
  TOKENLESS_ROUTE,
} from './rate-limit.constants';
import { ClientAddressUtils } from './utils/client-address.utils';
import { FailureWindowUtils } from './utils/failure-window.utils';
import { RateLimitGuard } from './rate-limit.guard';

// The rate limits of the API (D97), per client address — the proxy's X-Forwarded-For behind one
// (edge.ts): every route, the tokenless routes tighter (TokenlessRoute), a 429 with its standard
// Retry-After (RateLimitGuard), and the rejected tokens
// (AuthFailuresService, which the Runners' guard and the workflow MCP server ask). Global: Nest builds
// RunnerTokenGuard in the module of every controller that uses it (the runs', the worktrees'…).
@Global()
@Module({
  imports: [
    ThrottlerModule.forRootAsync({
      inject: [APP_CONFIG, Reflector],
      useFactory: ({ rateLimits }: AppConfig, reflector: Reflector): ThrottlerModuleOptions => ({
        errorMessage: RATE_LIMITED_MESSAGE,
        // The address the rejected tokens are counted by too: one reader of the client's address.
        getTracker: (_request, context) =>
          new ClientAddressUtils().addressOf(context.switchToHttp().getRequest<Request>()),
        throttlers: [
          { name: THROTTLERS.requests, ttl: RATE_WINDOW_MS, limit: rateLimits.perMinute },
          {
            name: THROTTLERS.tokenless,
            ttl: RATE_WINDOW_MS,
            limit: rateLimits.pairingPerMinute,
            skipIf: (context) =>
              !reflector.getAllAndOverride<boolean | undefined>(TOKENLESS_ROUTE, [
                context.getHandler(),
                context.getClass(),
              ]),
          },
        ],
      }),
    }),
  ],
  providers: [
    CodeSendsService,
    { provide: APP_GUARD, useClass: RateLimitGuard },
    AuthFailuresService,
    FailureWindowUtils,
    ClientAddressUtils,
  ],
  exports: [AuthFailuresService, ClientAddressUtils, CodeSendsService],
})
export class RateLimitModule {}

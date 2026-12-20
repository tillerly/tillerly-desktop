import type { CallHandler, ExecutionContext, NestInterceptor } from '@nestjs/common';
import type { Request } from 'express';
import type { Observable } from 'rxjs';
import { assertNoRefusal } from './assert';
import { NULL_CHARACTER_REFUSED } from './common.constants';
import { RequestRejected } from './common.errors';
import type { NullCharacterUtils } from './utils/null-character.utils';

// A body holding a null character (U+0000) in a text or a key, refused for every route — /mcp and
// /api/runner among them — once the guards let the request in: after the rate limits (ThrottlerGuard)
// and whoever's guard admits the caller, so that only an admitted caller pays the reading of its body,
// and before the route's pipe and its handler. Answered `400 REQUEST_REJECTED`, its issue naming the
// first place found that holds one. The target was read at the door (nullCharacterMiddleware).
export class NullCharacterInterceptor implements NestInterceptor {
  constructor(private readonly texts: NullCharacterUtils) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const issues = this.texts.bodyIssuesOf(context.switchToHttp().getRequest<Request>().body);
    assertNoRefusal(
      issues.length === 0 ? null : new RequestRejected(NULL_CHARACTER_REFUSED, issues),
    );
    return next.handle();
  }
}

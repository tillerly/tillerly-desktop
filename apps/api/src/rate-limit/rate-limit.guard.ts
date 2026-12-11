import { type ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerGuard, type ThrottlerLimitDetail } from '@nestjs/throttler';
import { RETRY_AFTER_HEADER } from '../common/common.constants';

// ThrottlerGuard, which names its Retry-After after each named throttler (Retry-After-requests,
// Retry-After-tokenless), with the standard Retry-After beside it: the seconds a client waits before
// it asks again, which every HTTP client reads.
@Injectable()
export class RateLimitGuard extends ThrottlerGuard {
  protected override throwThrottlingException(
    context: ExecutionContext,
    detail: ThrottlerLimitDetail,
  ): Promise<void> {
    const { res } = this.getRequestResponse(context);
    this.setResponseHeader(res, RETRY_AFTER_HEADER, detail.timeToBlockExpire);
    return super.throwThrottlingException(context, detail);
  }
}

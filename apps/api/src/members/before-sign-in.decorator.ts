import { applyDecorators, SetMetadata } from '@nestjs/common';
import { TokenlessRoute } from '../rate-limit/tokenless-route.decorator';
import { SIGNED_IN_BY_TOKEN } from './members.constants';

// A route a person reaches before they are signed in (D115) — signing in, an invitation's link —:
// what they send proves who they are (a password, an invitation's token), so the member guard leaves
// it alone, as it leaves a Runner's token; and anyone who reaches the service reaches it, so the tight
// throttler counts it (D97). GET /api/health too (D125): it proves nothing and answers nothing of
// anybody's.
export const BeforeSignIn = () =>
  applyDecorators(SetMetadata(SIGNED_IN_BY_TOKEN, true), TokenlessRoute());

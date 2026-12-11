import { SetMetadata } from '@nestjs/common';
import { TOKENLESS_ROUTE } from './rate-limit.constants';

// A route reached without a token or a sign-in — a Runner asking to be paired, a person signing in or
// opening an invitation's link (BeforeSignIn, D115) —: the tight throttler counts it too
// (TILLERLY_RATE_LIMIT_PAIRING_PER_MINUTE), besides the one of every route.
export const TokenlessRoute = () => SetMetadata(TOKENLESS_ROUTE, true);

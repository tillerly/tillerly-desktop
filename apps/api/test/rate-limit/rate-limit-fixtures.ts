import type { AppConfig, RateLimits } from '../../src/config/config.interface';
import { RATE_LIMIT_DEFAULTS } from '../../src/config/config.constants';
import { AuthFailuresService } from '../../src/rate-limit/auth-failures.service';
import { FailureWindowUtils } from '../../src/rate-limit/utils/failure-window.utils';

// The rejected tokens of the addresses, counted against the limits given (the defaults otherwise).
export const authFailures = (limits: Partial<RateLimits> = {}): AuthFailuresService =>
  new AuthFailuresService(
    { rateLimits: { ...RATE_LIMIT_DEFAULTS, ...limits } } as AppConfig,
    new FailureWindowUtils(),
  );

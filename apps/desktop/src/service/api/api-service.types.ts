import type { z } from 'zod';
import type {
  apiStepSchema,
  apiServiceReportSchema,
  apiStartStateSchema,
  appliedMigrationsSchema,
  endpointSchema,
  startFailureKindSchema,
  startFailureSchema,
  startWaitingSchema,
} from './api-service.validators';

export type ApiStep = z.infer<typeof apiStepSchema>;
export type ApiStartState = z.infer<typeof apiStartStateSchema>;
export type StartFailureKind = z.infer<typeof startFailureKindSchema>;
export type StartFailure = z.infer<typeof startFailureSchema>;
export type StartWaiting = z.infer<typeof startWaitingSchema>;
export type Endpoint = z.infer<typeof endpointSchema>;
export type AppliedMigrations = z.infer<typeof appliedMigrationsSchema>;
export type ApiServiceReport = z.infer<typeof apiServiceReportSchema>;

// How the supervisor's run ended (ApiSupervisorService.run): failed before the API was ready — its
// failure written, the service not restarted (exit 0) —; the API ended once ready — the service
// restarted (exit 1) —; or stopped by its service manager (exit 0).
export type ApiServiceEnd = 'failed' | 'crashed' | 'stopped';

// How a wait for a child of the service ended (ServiceChildUtils.until): it was ready, it ended, or
// the time was out.
export type ChildWait = 'ready' | 'ended' | 'timeout';

// Why the keychain cannot be read (D188, D211): locked, which the person's sign-in to their desktop
// undoes, or missing, a Linux with no Secret Service.
export type KeychainRefusalKind = 'locked' | 'missing';

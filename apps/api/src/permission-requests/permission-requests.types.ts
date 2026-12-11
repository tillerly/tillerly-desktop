import type { z } from 'zod';
import type {
  answerPermissionRequestBodySchema,
  permissionRequestStatusSchema,
  permissionRequestsQuerySchema,
  runningRunOwnerRowsSchema,
  permissionRequestViewSchema,
} from './permission-requests.validators';

export type PermissionRequestStatus = z.infer<typeof permissionRequestStatusSchema>;

export type PermissionRequestsQuery = z.infer<typeof permissionRequestsQuerySchema>;

export type AnswerPermissionRequestBody = z.infer<typeof answerPermissionRequestBodySchema>;

// The status an answer leaves a request in (ANSWER_STATUSES).
export type AnsweredStatus = Extract<PermissionRequestStatus, 'allowed' | 'denied'>;

// What came of a Permission request the Runner posted: stored now, stored already under its id (a
// post sent again), refused for another of its run, kind and target still pending, or its run no
// longer running.
export type PermissionAskOutcome = 'added' | 'known' | 'pending_already' | 'run_ended';

// A run still running, as add's locked read returns it.
export type RunningRunOwnerRow = z.infer<typeof runningRunOwnerRowsSchema>[number];

export type PermissionRequestView = z.infer<typeof permissionRequestViewSchema>;

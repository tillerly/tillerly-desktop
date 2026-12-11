import type { z } from 'zod';
import type { QueuedRunView } from '@tillerly/contracts/runs/runs.types';
import type { runJobSchema } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.validators';

// Where a job's session works, as the protocol states it (checkoutRequestSchema).
export type CheckoutRequest = z.input<typeof runJobSchema>['workspace'];

// The run queued for a session started, as the dashboard reads a run just queued.
export type StartedSession = QueuedRunView;

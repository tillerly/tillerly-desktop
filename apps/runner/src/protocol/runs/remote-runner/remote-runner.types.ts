import type { z } from 'zod';
import type {
  reportedRunSchema,
  runnerAskEventSchema,
  runnerCapabilitySchema,
  runnerConfigurationSchema,
  runnerEventTypeSchema,
  runnerHarnessesBodySchema,
  runnerHelloBodySchema,
  runnerInitBodySchema,
  runnerLogsBodySchema,
  runnerRemoveWorktreeEventSchema,
  runnerResultBodySchema,
  runnerScanBodySchema,
  runnerUsageBodySchema,
} from './remote-runner.validators';

export type RunnerEventType = z.infer<typeof runnerEventTypeSchema>;

// What a page's ask writes on the stream: when, and the tenant that asked.
export type RunnerAskEvent = z.input<typeof runnerAskEventSchema>;

export type RunnerRemoveWorktreeEvent = z.input<typeof runnerRemoveWorktreeEventSchema>;

export type RunnerHarnessesBody = z.infer<typeof runnerHarnessesBodySchema>;

export type RunnerUsageBody = z.infer<typeof runnerUsageBodySchema>;

export type RunnerScanBody = z.infer<typeof runnerScanBodySchema>;

export type ReportedRunBody = z.infer<typeof reportedRunSchema>;

export type RunnerHelloBody = z.infer<typeof runnerHelloBodySchema>;

export type RunnerCapability = z.infer<typeof runnerCapabilitySchema>;

export type RunnerLogsBody = z.infer<typeof runnerLogsBodySchema>;

export type RunnerInitBody = z.infer<typeof runnerInitBodySchema>;

export type RunnerResultBody = z.infer<typeof runnerResultBodySchema>;

export type RunnerConfiguration = z.infer<typeof runnerConfigurationSchema>;

// Whether a Runner said hello on an open stream: jobs and cancels can be written to it.
export type RunnerPresence = 'connected' | 'away';

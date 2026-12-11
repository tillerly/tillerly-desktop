import { z } from 'zod';

export const runStatusSchema = z.enum(['queued', 'running', 'succeeded', 'failed', 'cancelled']);

// Why a run failed, as a closed set (D159, D182): what the Runner can tell — its member's cancel,
// the timeout, MCP servers nothing hid, MCP servers it was given that its harness did not load, its own
// stop, a harness that did not start, a harness that ended without a result —, a job the Runner
// refused (the API's, from not_started), and anything else.
// Told beside the failure's words, so the dashboard says where it is fixed.
export const runFailureKindSchema = z.enum([
  'cancelled',
  'timeout',
  'unknown_servers',
  'servers_missing',
  'interrupted',
  'harness_missing',
  'no_result',
  'job_refused',
  'other',
]);

export const logKindSchema = z.enum([
  'system',
  'text',
  'tool',
  'tool_error',
  'retry',
  'result',
  'stderr',
]);

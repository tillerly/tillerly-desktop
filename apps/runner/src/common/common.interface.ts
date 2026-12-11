import type { z } from 'zod';

// One reason the pipe refused a request: where, and which rule.
export interface RequestIssue {
  path: string;
  message: string;
}

// What every refusal answers, over HTTP.
export interface ErrorAnswer {
  code: string;
  message: string;
  issues?: RequestIssue[];
}

// How a process ended: its exit code (null when a signal ended it), or why it could not start.
export interface ProcessExit {
  code: number | null;
  error?: Error;
}

// A text that must be JSON of one shape, read without ever quoting it: a secret, for one.
export interface JsonText<T> {
  text: string | null;
  schema: z.ZodType<T>;
}

// A JSON column of a row, and what it reads as when it is malformed.
export interface JsonColumn<T> {
  value: string | null;
  schema: z.ZodType<T>;
  fallback: T;
}

// A value kept in memory until it expires (TtlCacheUtils): one rebuilt from the database or the remote
// service, never a decision.
export interface TtlEntry<V> {
  value: V;
  expiresAt: number;
}

// How long a value is kept, from when (now, unless said).
export interface TtlOptions {
  ttlMs: number;
  now?: number;
}

export interface ExecResult {
  code: number;
  stdout: string;
  stderr: string;
}

// Where a process runs, and with what environment.
export interface SpawnPlace {
  cwd?: string;
  env?: NodeJS.ProcessEnv;
}

export interface ExecOptions {
  file: string;
  args: string[];
  cwd?: string;
  timeoutMs?: number;
  env?: NodeJS.ProcessEnv;
  // Stops its group when aborted, as its timeout does: a session cancelled while its clone is made.
  signal?: AbortSignal;
}

// What an environment is built without (EnvironmentUtils.without): these variables, and every one
// that starts with one of these prefixes.
export interface EnvironmentFilter {
  names?: readonly string[];
  prefixes?: readonly string[];
}

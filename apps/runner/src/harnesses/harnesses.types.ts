import type { z } from 'zod';
import type { PermissionKind } from '../protocol/policies/policies.types';
import type { RunnerConfiguration } from '../protocol/runs/remote-runner/remote-runner.types';
import type { permissionPromptCallSchema } from './harnesses.validators';

// A harness as the Runner's member set it on the Harness page: where its CLI is, and its login.
export type ConfiguredHarness = RunnerConfiguration['harnesses'][number];

// The call of a harness's permission prompt tool (D154): its fields, the harness's own.
export type PermissionPromptCall = z.infer<typeof permissionPromptCallSchema>;

// What a harness's adapter reads in that call: a Permission request to ask — a command outside the
// sandbox, a tool of an MCP server, by the harness's names —, or what no member is asked, refused at
// once in words for its agent. `exact` is what the harness would do, whole and uncut (a command, a
// tool's arguments): an answer once is for that call only.
export type PermissionPromptReading =
  | { outcome: 'ask'; kind: PermissionKind; target: string; detail: string | null; exact: string }
  | { outcome: 'refused'; message: string };

// What a rule of a session's files denies (D176): writing, or reading.
export type FileDenialAccess = 'write' | 'read';

// What a rule of a session's files names: a path of the machine, with all it holds, or a name in any
// folder (`.env`, `.git`).
export type FileDenialScope = 'path' | 'name';

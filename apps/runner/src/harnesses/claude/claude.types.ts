import type { z } from 'zod';
import type {
  claudeGlobalConfigSchema,
  claudePermissionCallSchema,
  contentPartSchema,
  streamEventSchema,
  usageResultSchema,
} from './claude.validators';

export type ClaudeStreamEvent = z.infer<typeof streamEventSchema>;

export type ClaudeContentPart = z.infer<typeof contentPartSchema>;

export type ClaudeUsageResult = z.infer<typeof usageResultSchema>;

export type ClaudePermissionCall = z.infer<typeof claudePermissionCallSchema>;

// The input of the tool a permission prompt is about, as Claude Code sent it.
export type ClaudeToolInput = NonNullable<ClaudePermissionCall['input']>;

// What the permission prompt tool answers Claude Code, its one text block's JSON: allowed, with the
// input it was asked about (older versions require it), or denied with why.
export type ClaudePermissionAnswer =
  { behavior: 'allow'; updatedInput: ClaudeToolInput } | { behavior: 'deny'; message: string };

// What a session's start reads of Claude Code's per-folder state.
export type ClaudeGlobalConfig = z.infer<typeof claudeGlobalConfigSchema>;

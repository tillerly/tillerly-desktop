import { z } from 'zod';

// The call of a harness's permission prompt tool, as the Runner's MCP server takes it (ask_permission,
// D154): a JSON object whose fields are the harness's own, read by its adapter
// (HarnessPermissionPrompt.readingOf) — every field kept, none trusted.
export const permissionPromptCallSchema = z.object({}).catchall(z.json());

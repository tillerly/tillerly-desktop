import type { LogKind } from '@tillerly/runner/protocol/runs/runs.types';

// The log follows the page's theme (D139): what the agent says in the text's colour, a tool call
// in Geist Mono and grey, the API's and the service's lines quieter, the result bold, and red only for
// what failed — a tool's error, the harness's errors —, bold too.
export const LOG_KIND_CLASS: Record<LogKind, string> = {
  system: 'text-text-3',
  text: 'text-foreground',
  tool: 'font-mono text-xs text-text-2',
  tool_error: 'font-semibold text-destructive',
  stderr: 'font-semibold text-destructive',
  retry: 'text-text-3',
  result: 'font-semibold text-foreground',
};

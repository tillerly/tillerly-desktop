import type { FileAccess, GitAccessKind, ShellAccess } from './harnesses.types';

export interface HarnessCheckResult {
  ok: boolean;
  message: string;
  version?: string;
}

export interface McpHttpServer {
  type: 'http';
  url: string;
  headers: Record<string, string>;
}

// What a harness can guarantee of a policy, by capability: a session asking for anything else does
// not start on it.
export interface HarnessGuarantees {
  files: readonly FileAccess[];
  shell: readonly ShellAccess[];
  git: readonly GitAccessKind[];
}

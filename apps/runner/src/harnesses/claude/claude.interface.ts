import type { FileDenial, HarnessRunSpec } from '../harnesses.interface';
import type {
  AgentPolicy,
  HarnessServerStatus,
  HarnessEvent,
} from '../../protocol/harnesses/harnesses.types';
import type { McpHttpServer } from '../../protocol/harnesses/harnesses.interface';
import type { PermissionPromptReading } from '../harnesses.types';
import type { ClaudeContentPart, ClaudeStreamEvent, ClaudeToolInput } from './claude.types';

// One kind of line of stream-json: which events it is, and what the dashboard shows of them.
export interface ClaudeEventHandler {
  matches: (event: ClaudeStreamEvent) => boolean;
  parse: (event: ClaudeStreamEvent, nested: boolean) => HarnessEvent[];
}

// What a part of an assistant message becomes in the log.
export interface ClaudePartRenderer {
  render: (part: ClaudeContentPart, nested: boolean) => HarnessEvent[];
}

// The settings file a session of Claude Code starts with (--settings): its permissions, and its
// sandbox when its commands are confined.
export interface ClaudeSettings {
  permissions: ClaudePermissions;
  // The servers of the .mcp.json files around the session's folder, which Claude Code would load
  // with no question in print mode: a session has the servers it is given, never a repository's.
  disabledMcpjsonServers: string[];
  // No hook runs, a skill's own (its frontmatter's `hooks`, run outside the sandbox) among them, and
  // no skill's inline shell (`!` and a fenced block of it) runs when the skill is invoked.
  disableAllHooks: true;
  disableSkillShellExecution: true;
  // The files no CLAUDE.md loads, an import's among them: the table's rows the session may
  // not read, as picomatch globs of absolute paths.
  claudeMdExcludes: string[];
  sandbox?: ClaudeSandboxSettings;
}

// The copy of a session's guidance: the run's folder it is made in, and the clones it is copied from,
// in their order (the first clone's skill kept when two have one of the same name).
export interface ClaudeGuidanceInput {
  dir: string;
  clones: readonly string[];
}

// A skill a clone holds: its folder's name, and its SKILL.md.
export interface ClaudeRepositorySkill {
  name: string;
  file: string;
}

// Claude Code's sandbox, as its settings name it: Seatbelt on macOS, bubblewrap on Linux and WSL2.
export interface ClaudeSandboxSettings {
  enabled: true;
  failIfUnavailable: true;
  autoAllowBashIfSandboxed: boolean;
  // Whether a command may ask to be retried outside it (dangerouslyDisableSandbox): a confined
  // session's may, and Claude Code asks the Runner's permission prompt tool, its member answering
  // (D154); a session that only reads git's history never does.
  allowUnsandboxedCommands: boolean;
  // The commands its member's Policy runs outside it (D153), as Claude Code's exact patterns (the
  // command alone): a compound command leaves the sandbox only when each of its parts is one.
  excludedCommands: string[];
  // The ports of a proxy of the Runner's (D133): Claude Code starts none of its own, and its sandbox
  // lets the commands out to them only.
  network: {
    allowedDomains: string[];
    deniedDomains: string[];
    // No Unix socket (D160): never the Runner's control socket, whose writes answer for the machine.
    allowAllUnixSockets: false;
    httpProxyPort?: number;
    socksProxyPort?: number;
  };
  filesystem: { allowWrite: string[]; denyWrite: string[]; denyRead: string[] };
}

// Claude Code's permissions: its rules (Bash(git *), Edit(//path/**), mcp__server__tool) and its mode.
export interface ClaudePermissions {
  defaultMode?: string;
  allow: string[];
  deny: string[];
}

// The rules one part of a policy is written as.
export interface ClaudeRules {
  defaultMode?: string;
  allow?: readonly string[];
  deny?: readonly string[];
}

// What a session's permissions are written from: its policy, its table of rules, the
// clones it works from, which git never changes, and the servers Claude Code loads by itself, of
// which the session sees only those it is granted.
export interface ClaudePermissionsInput {
  policy: AgentPolicy;
  // Where it never writes nor reads (HarnessRunSpec.denials): its Edit and Read rules.
  denials: readonly FileDenial[];
  clones: readonly string[];
  harnessServers: readonly string[];
  // The commands its member's Policy runs outside the sandbox (D153): no sandbox approves them.
  outsideCommands: readonly string[];
}

// What a session's settings file is written from: its spec, the servers Claude Code loads by itself
// (ClaudeServerListService) and those of the .mcp.json files around its folder
// (ClaudeProjectServersUtils).
export interface ClaudeSettingsInput extends Pick<
  HarnessRunSpec,
  'policy' | 'denials' | 'clones' | 'sandbox'
> {
  harnessServers: readonly string[];
  projectServers: readonly string[];
}

// A status of `claude mcp list`, by the words it shows.
export interface ClaudeServerStatusRule {
  pattern: RegExp;
  status: HarnessServerStatus;
}

// A server of a session's MCP configuration (--mcp-config), as Claude Code reads it: its address and
// credentials, and how long a call of it may take (ms) — given to the Runner's server only, whose
// ask_permission waits for a member (D154).
export interface ClaudeMcpServer extends McpHttpServer {
  timeout?: number;
}

// The MCP configuration file of a session.
export interface ClaudeMcpConfig {
  mcpServers: Record<string, ClaudeMcpServer>;
}

// One way of reading a call of the permission prompt tool (D154): when it holds, by the tool Claude
// Code would run and its input, and what it reads as.
export interface ClaudePermissionWay {
  holds: (tool: string, input: ClaudeToolInput) => boolean;
  read: (tool: string, input: ClaudeToolInput) => PermissionPromptReading;
}

// One row of the table of a session's files in Claude Code's words: its sandbox's form, and the
// permission rules of its file tools.
export interface ClaudeFileDenialForm {
  sandbox: (target: string) => string;
  permission: (target: string) => string[];
  // The memory files' exclusions (`claudeMdExcludes`): none for a write.
  memoryExcludes: (target: string) => string[];
}

// The sandbox's part of a session's table of rules: where its commands never write, never read.
export interface ClaudeSandboxDenials {
  denyWrite: string[];
  denyRead: string[];
}

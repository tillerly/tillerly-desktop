import type {
  HarnessAdapterShape,
  HarnessCheckInput,
  HarnessEventParser,
  HarnessInvocation,
  HarnessRunSpec,
  HarnessStartInput,
  PermissionVerdict,
  UsageInput,
} from './harnesses.interface';
import type { PermissionPromptCall, PermissionPromptReading } from './harnesses.types';
import type { HarnessCheckResult } from '../protocol/harnesses/harnesses.interface';
import type {
  HarnessServer,
  HarnessUsageReading,
  LoadedServer,
} from '../protocol/harnesses/harnesses.types';
import type { DomainError } from '../common/domain-error';

// What the Runner needs from an agent CLI to run it. Claude Code is the first; another harness (OpenAI
// Codex, ...) is one more subclass, provided under HARNESS_ADAPTERS, beside its HarnessDescriptor.
export abstract class HarnessAdapter implements HarnessAdapterShape {
  abstract readonly key: string;
  // The environment variable that carries an API key, when the harness does not use its own login.
  abstract readonly apiKeyEnv: string;
  // The environment variables to remove before starting the harness.
  abstract readonly envToRemove: readonly string[];
  abstract readonly passedEnvPrefixes: readonly string[];
  abstract readonly homeNoRead: readonly string[];
  // The prefixes of the variables that change how the harness starts or whom it calls: no command
  // secret of a member's Policy sets one (D153).
  abstract readonly reservedEnvPrefixes: readonly string[];

  abstract resolveBinary(configured: string | null): Promise<string | null>;

  abstract check(input: HarnessCheckInput): Promise<HarnessCheckResult>;

  // The MCP servers the harness authorizes itself (an OAuth login, a server it was told of), with
  // whether each is connected: what the Runner reports.
  abstract listServers(binaryPath: string): Promise<HarnessServer[]>;

  abstract prepare(spec: HarnessRunSpec): Promise<HarnessInvocation>;

  // What the harness's own state, outside the Runner's settings, says against starting a session in
  // these folders (D176): a refusal, or null. Read before every session; one it cannot read
  // refuses — a check never fails open in silence.
  abstract startRefusalOf(input: HarnessStartInput): Promise<DomainError | null>;

  // MCP servers a session of this CLI loaded that its settings did not know: hidden from the next.
  abstract rememberServers(binaryPath: string, names: readonly string[]): void;

  // Of the servers a session reports loaded, those it may not load, compared as the harness tells two
  // names apart.
  abstract serversNotKnown(known: readonly string[], loaded: readonly string[]): string[];

  // Of the servers a session is given, those it did not load or cannot use, each with its status in
  // the harness's words (D182): the session is stopped on them before its agent works.
  abstract serversMissing(given: readonly string[], loaded: readonly LoadedServer[]): string[];

  // What a member does about a server given that did not load, in the harness's words (D182).
  abstract readonly missingServersHelp: string;

  abstract createParser(): HarnessEventParser;

  // A call of its permission prompt tool (the Runner's ask_permission, D154) read as a Permission
  // request, in the harness's words: what it asks, or a refusal at once.
  abstract permissionReadingOf(call: PermissionPromptCall): PermissionPromptReading;

  // The verdict as its permission prompt tool must answer it, for the Runner's MCP server to send back.
  abstract permissionAnswerOf(verdict: PermissionVerdict, call: PermissionPromptCall): object;

  // The plan usage of the account logged in, read without a model call; absent when the harness
  // cannot tell it.
  readUsage?(input: UsageInput): Promise<HarnessUsageReading>;
}

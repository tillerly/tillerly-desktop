import { Injectable } from '@nestjs/common';
import { mkdir, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { EnvironmentUtils } from '../../common/utils/environment.utils';
import { ProcessUtils } from '../../common/utils/process.utils';
import { JsonUtils } from '../../common/utils/json.utils';
import { OptionalUtils } from '../../common/utils/optional.utils';
import { TextUtils } from '../../common/utils/text.utils';
import { HarnessAdapter } from '../harness.port';
import type {
  HarnessCheckInput,
  HarnessEventParser,
  HarnessInvocation,
  HarnessRunSpec,
  HarnessStartInput,
  PermissionVerdict,
  UsageInput,
} from '../harnesses.interface';
import type { PermissionPromptCall, PermissionPromptReading } from '../harnesses.types';
import type { McpHttpServer } from '../../protocol/harnesses/harnesses.interface';
import { RUNNER_SERVER, RUNNER_TOOLS, WORKFLOW_SERVER } from '../../protocol/runs/runs.constants';
import type { HarnessCheckResult } from '../../protocol/harnesses/harnesses.interface';
import {
  CLAUDE_ACCOUNT_ENV_REMOVED,
  CLAUDE_ADDED_DIRS_MEMORY_ENV,
  CLAUDE_BASH_TOOL,
  CLAUDE_CHECK_TIMEOUT_MS,
  CLAUDE_GUIDANCE_DIR,
  CLAUDE_HOME_NO_READ,
  CLAUDE_INIT_PRESENT_STATUSES,
  CLAUDE_MCP_IDLE_TIMEOUT_ENV,
  CLAUDE_MCP_TOOL,
  CLAUDE_MISSING_SERVERS_HELP,
  CLAUDE_PASSED_ENV_PREFIXES,
  CLAUDE_PERMISSION_PROMPT_FLAG,
  CLAUDE_PLUGIN_DIR_FLAG,
  CLAUDE_RESERVED_ENV_PREFIXES,
  CLAUDE_SERVER_NOT_LOADED,
  CLAUDE_SESSION_ENV,
  CLAUDE_SETTING_SOURCES_ARGS,
  CLAUDE_USAGE_TIMEOUT_MS,
} from './claude.constants';
import type { ClaudeMcpConfig, ClaudeMcpServer, ClaudePermissionWay } from './claude.interface';
import type { ClaudePermissionAnswer, ClaudeToolInput } from './claude.types';
import {
  CLAUDE_API_KEY_ENV,
  CLAUDE_HARNESS_KEY,
} from '../../protocol/harnesses/claude/claude.constants';
import { ClaudeUsageError } from './claude.errors';
import type {
  HarnessServer,
  HarnessUsageReading,
  LoadedServer,
} from '../../protocol/harnesses/harnesses.types';
import {
  authStatusSchema,
  claudePermissionCallSchema,
  claudeUnsandboxedBashSchema,
} from './claude.validators';
import { ClaudeBinaryUtils } from './utils/claude-binary.utils';
import { ClaudeEventParserUtils } from './utils/claude-event-parser.utils';
import { ClaudeGuidanceUtils } from './utils/claude-guidance.utils';
import { ClaudeProjectServersUtils } from './utils/claude-project-servers.utils';
import { ClaudeServerNameUtils } from './utils/claude-server-name.utils';
import { ClaudeServerListService } from './claude-server-list.service';
import { ClaudeSettingsUtils } from './utils/claude-settings.utils';
import { ClaudeUsageUtils } from './utils/claude-usage.utils';
import type { DomainError } from '../../common/domain-error';
import { ClaudeVersionUtils } from './utils/claude-version.utils';
import { ClaudeExternalImportsUtils } from './utils/claude-external-imports.utils';

// The edge of Claude Code: its flags, its files, what it prints. Nothing outside harnesses/ knows any
// of it.
@Injectable()
export class ClaudeHarnessAdapter extends HarnessAdapter {
  readonly key = CLAUDE_HARNESS_KEY;
  readonly apiKeyEnv = CLAUDE_API_KEY_ENV;
  readonly envToRemove = CLAUDE_SESSION_ENV;
  readonly passedEnvPrefixes = CLAUDE_PASSED_ENV_PREFIXES;
  readonly homeNoRead = CLAUDE_HOME_NO_READ;
  readonly reservedEnvPrefixes = CLAUDE_RESERVED_ENV_PREFIXES;
  readonly missingServersHelp = CLAUDE_MISSING_SERVERS_HELP;

  // How a call of its permission prompt tool reads (D154), the first way that holds: a command
  // retried outside the sandbox is a command to ask about; a tool of the Runner's or the workflow's
  // server is the code's to grant, never a member's; another MCP tool is a tool to ask about, its
  // arguments the detail; a command in the sandbox, and anything else, is refused at once.
  private readonly permissionWays: readonly ClaudePermissionWay[] = [
    {
      holds: (tool, input) =>
        tool === CLAUDE_BASH_TOOL && claudeUnsandboxedBashSchema.safeParse(input).success,
      read: (_tool, input) => ({
        outcome: 'ask',
        kind: 'command',
        target: claudeUnsandboxedBashSchema.parse(input).command,
        detail: null,
        exact: claudeUnsandboxedBashSchema.parse(input).command,
      }),
    },
    {
      holds: (tool) => tool === CLAUDE_BASH_TOOL,
      read: () => ({
        outcome: 'refused',
        message:
          'A command in the sandbox is allowed by its rules, never asked: only one retried outside the sandbox is asked of your member',
      }),
    },
    {
      holds: (tool) => this.codeServerPrefixes().some((prefix) => tool.startsWith(prefix)),
      read: (tool) => ({
        outcome: 'refused',
        message: `${tool} is granted by the code, never asked of your member`,
      }),
    },
    {
      holds: (tool) => CLAUDE_MCP_TOOL.test(tool),
      read: (tool, input) => ({
        outcome: 'ask',
        kind: 'tool',
        target: tool,
        detail: JSON.stringify(input),
        exact: JSON.stringify(input),
      }),
    },
  ];
  private readonly notAsked: ClaudePermissionWay = {
    holds: () => true,
    read: (tool) => ({
      outcome: 'refused',
      message: `${tool || 'This tool'} is not something a Permission request asks: denied`,
    }),
  };

  // The answer of its permission prompt tool, by whether the request was allowed.
  private readonly permissionAnswers: Readonly<
    Record<
      `${boolean}`,
      (verdict: PermissionVerdict, input: ClaudeToolInput) => ClaudePermissionAnswer
    >
  > = {
    true: (_verdict, input) => ({ behavior: 'allow', updatedInput: input }),
    false: (verdict) => ({ behavior: 'deny', message: verdict.message }),
  };

  constructor(
    private readonly processes: ProcessUtils,
    private readonly binary: ClaudeBinaryUtils,
    private readonly parser: ClaudeEventParserUtils,
    private readonly usage: ClaudeUsageUtils,
    private readonly serverNames: ClaudeServerNameUtils,
    private readonly settings: ClaudeSettingsUtils,
    private readonly serverList: ClaudeServerListService,
    private readonly projectServers: ClaudeProjectServersUtils,
    private readonly environment: EnvironmentUtils,
    private readonly text: TextUtils,
    private readonly json: JsonUtils,
    private readonly versions: ClaudeVersionUtils,
    private readonly guidance: ClaudeGuidanceUtils,
    private readonly optional: OptionalUtils,
    private readonly externalImports: ClaudeExternalImportsUtils,
  ) {
    super();
  }

  resolveBinary(configured: string | null): Promise<string | null> {
    return Promise.resolve(this.binary.resolve(configured));
  }

  async check({ binaryPath, authMode }: HarnessCheckInput): Promise<HarnessCheckResult> {
    const versionResult = await this.processes.execFile({
      file: binaryPath,
      args: ['--version'],
      cwd: homedir(),
      timeoutMs: CLAUDE_CHECK_TIMEOUT_MS,
    });
    if (versionResult.code !== 0) {
      return {
        ok: false,
        message: `Claude Code at ${binaryPath} does not start: ${this.text.firstLine(versionResult.stderr)}`,
      };
    }
    const version = this.text.firstLine(versionResult.stdout);
    // The key is the API's to judge: the CLI starts, which is all this machine can tell.
    if (authMode === 'api_key') {
      return {
        ok: true,
        message: this.warned(
          'Ready: the sessions use the API key saved on the Harness page',
          version,
        ),
        version,
      };
    }
    const status = await this.processes.execFile({
      file: binaryPath,
      args: ['auth', 'status'],
      cwd: homedir(),
      timeoutMs: CLAUDE_CHECK_TIMEOUT_MS,
    });
    const login = this.json.parseText({ text: status.stdout, schema: authStatusSchema });
    if (!login?.loggedIn) {
      return {
        ok: false,
        message: `Claude Code is not logged in: run ${binaryPath} and use /login`,
        version,
      };
    }
    const plan = login.subscriptionType ? ` (${login.subscriptionType} plan)` : '';
    return {
      ok: true,
      message: this.warned(`Ready: logged in as ${login.email ?? 'unknown'}${plan}`, version),
      version,
    };
  }

  // A ready message with the warning of a version older than the one tried, when it is: the
  // Harness page shows the message as it comes.
  private warned(message: string, version: string): string {
    return [message].concat(this.versions.warningOf(version) ?? []).join('. ');
  }

  listServers(binaryPath: string): Promise<HarnessServer[]> {
    return this.serverList.listed(binaryPath);
  }

  // Refused while Claude Code may import files outside the session's folders.
  startRefusalOf(input: HarnessStartInput): Promise<DomainError | null> {
    return this.externalImports.refusalOf(input);
  }

  async prepare(spec: HarnessRunSpec): Promise<HarnessInvocation> {
    await mkdir(spec.filesDir, { recursive: true, mode: 0o700 });
    const settingsPath = join(spec.filesDir, 'settings.json');
    const mcpConfigPath = join(spec.filesDir, 'mcp.json');
    const [harnessServers, projectServers] = await Promise.all([
      this.serverList.loadedBy(spec.binaryPath),
      this.projectServers.namesAround(spec.cwd),
    ]);
    const settings = this.settings.of({
      policy: spec.policy,
      denials: spec.denials,
      clones: spec.clones,
      sandbox: spec.sandbox,
      harnessServers,
      projectServers,
    });
    await writeFile(settingsPath, JSON.stringify(settings, null, 2), { mode: 0o600 });
    // Holds the credentials of the MCP servers: private to the user and removed after the run.
    await writeFile(mcpConfigPath, JSON.stringify(this.mcpConfigOf(spec), null, 2), {
      mode: 0o600,
    });
    // Its guidance: its clones' skills copied into the run's folder, given as a plugin.
    const guidanceDir = join(spec.filesDir, CLAUDE_GUIDANCE_DIR);
    const skills = await this.guidance.copy({ dir: guidanceDir, clones: spec.clones });
    // The prompt must follow -p directly: --add-dir and --mcp-config take several values.
    const args = [
      '-p',
      spec.prompt,
      '--model',
      spec.model,
      '--settings',
      settingsPath,
      '--mcp-config',
      mcpConfigPath,
      '--output-format',
      'stream-json',
      '--verbose',
    ].concat(
      CLAUDE_SETTING_SOURCES_ARGS,
      this.optional.itemsWhen(skills.length > 0, [CLAUDE_PLUGIN_DIR_FLAG, guidanceDir]),
      this.permissionPromptArgsOf(spec),
      this.resumeArgsOf(spec),
      this.addDirArgsOf(spec),
    );
    const knownServers = Object.keys(spec.mcpServers).concat(
      spec.policy.mcp.map((grant) => grant.harnessName ?? grant.server),
      harnessServers,
      projectServers,
    );
    return {
      command: spec.binaryPath,
      args,
      knownServers: Array.from(new Set(knownServers)),
      givenServers: this.givenServersOf(spec),
      // A call that waits for a member is not cut at Claude Code's 5 minutes (D154): it waits within
      // the session's timeout, as its server's entry says. The CLAUDE.md of each folder given by
      // --add-dir, its clones', is read: no source of settings reads the working folder's.
      env: {
        [CLAUDE_MCP_IDLE_TIMEOUT_ENV]: String(spec.timeoutMs),
        [CLAUDE_ADDED_DIRS_MEMORY_ENV]: '1',
      },
    };
  }

  permissionReadingOf(call: PermissionPromptCall): PermissionPromptReading {
    const read = claudePermissionCallSchema.parse(call);
    const input = this.toolInputOf(call);
    return (
      this.permissionWays.find((way) => way.holds(read.tool_name, input)) ?? this.notAsked
    ).read(read.tool_name, input);
  }

  // Exactly one text block of JSON, written by the Runner's server: allowed with the input it was
  // asked about, as it came, or denied with why.
  permissionAnswerOf(
    verdict: PermissionVerdict,
    call: PermissionPromptCall,
  ): ClaudePermissionAnswer {
    return this.permissionAnswers[`${verdict.allowed}`](verdict, this.toolInputOf(call));
  }

  // The input of the tool a call is about, under either name Claude Code gives it; none: empty.
  private toolInputOf(call: PermissionPromptCall): ClaudeToolInput {
    const read = claudePermissionCallSchema.parse(call);
    return read.input ?? read.tool_input ?? {};
  }

  // The tools of the servers the code grants, by Claude Code's names: the Runner's and the workflow's.
  private codeServerPrefixes(): string[] {
    return [RUNNER_SERVER, WORKFLOW_SERVER].map(
      (server) => `mcp__${this.serverNames.toolPrefixOf(server)}__`,
    );
  }

  // The session's MCP configuration: each server as the job gives it, the Runner's with the session's
  // timeout, so that a Permission request waits for its member (D154).
  private mcpConfigOf({ mcpServers, timeoutMs }: HarnessRunSpec): ClaudeMcpConfig {
    return {
      mcpServers: Object.fromEntries(
        Object.entries(mcpServers).map(([name, server]) => [
          name,
          this.mcpServerOf(name, server, timeoutMs),
        ]),
      ),
    };
  }

  private mcpServerOf(name: string, server: McpHttpServer, timeoutMs: number): ClaudeMcpServer {
    return {
      type: server.type,
      url: server.url,
      headers: server.headers,
      timeout: name === RUNNER_SERVER ? timeoutMs : undefined,
    };
  }

  // The Runner's ask_permission as Claude Code's permission prompt tool (D154), for a session
  // that asks: what no rule and no mode decides is asked of the member. A session that does not — of a
  // control plane before D154 — is given no flag, and Claude Code denies what it would ask.
  private permissionPromptArgsOf({ asksPermissions }: HarnessRunSpec): string[] {
    return asksPermissions
      ? [
          CLAUDE_PERMISSION_PROMPT_FLAG,
          `mcp__${this.serverNames.toolPrefixOf(RUNNER_SERVER)}__${RUNNER_TOOLS.ask}`,
        ]
      : [];
  }

  // A resumed conversation is forked: each start writes its turn into a conversation of its own, so
  // that a start stopped at its init (LocalRunner's restart for servers nothing hid) leaves the
  // resumed one as it was, and the start after it sends its prompt once — resumed in place, the
  // stopped start had already written the prompt into it (verified on 2.1.280). The run's session id
  // is the fork's, which the next turn resumes. None for a conversation that starts.
  private resumeArgsOf({ resumeSessionId }: HarnessRunSpec): string[] {
    return resumeSessionId ? ['--resume', resumeSessionId, '--fork-session'] : [];
  }

  // The folders it reaches beyond its working directory; none when there are none.
  private addDirArgsOf({ addDirs }: HarnessRunSpec): string[] {
    return addDirs.length > 0 ? ['--add-dir'].concat(addDirs) : [];
  }

  // The servers a session is given (D182): every one of its MCP configuration — the workflow's, the
  // Runner's, a connector's with its stored credential — and every grant Claude Code authorizes, by the
  // name it knows it by. A grant with no such name is a server of the configuration, already counted.
  private givenServersOf({ mcpServers, policy }: HarnessRunSpec): string[] {
    const harnessNames = policy.mcp
      .map((grant) => grant.harnessName)
      .filter((name): name is string => name !== null);
    return Array.from(new Set(Object.keys(mcpServers).concat(harnessNames)));
  }

  rememberServers(binaryPath: string, names: readonly string[]): void {
    // Remembered at once; kept on disk meanwhile (a write that fails is no session's failure).
    void this.serverList.remember(binaryPath, names);
  }

  // By their tool prefix, as Claude Code's permissions name them: a grant stored as
  // "claude_ai_Datadog" is the server Claude Code reports as "claude.ai Datadog".
  serversNotKnown(known: readonly string[], loaded: readonly string[]): string[] {
    const prefixes = new Set(known.map((name) => this.serverNames.toolPrefixOf(name)));
    return loaded.filter((name) => !prefixes.has(this.serverNames.toolPrefixOf(name)));
  }

  // By their tool prefix, as serversNotKnown compares them: a given server its init does not list —
  // what `--setting-sources ''` does to one of `claude mcp add` (D182) —, or lists with a status that
  // is neither connected nor pending ("needs-auth", "failed"), each named with its status.
  serversMissing(given: readonly string[], loaded: readonly LoadedServer[]): string[] {
    const statuses = new Map(
      loaded.map((server) => [this.serverNames.toolPrefixOf(server.name), server]),
    );
    const named = new Map(given.map((name) => [this.serverNames.toolPrefixOf(name), name]));
    return Array.from(named)
      .map(([prefix, name]) => statuses.get(prefix) ?? { name, status: CLAUDE_SERVER_NOT_LOADED })
      .filter((server) => !CLAUDE_INIT_PRESENT_STATUSES.has(server.status))
      .map((server) => `${server.name} (${server.status})`);
  }

  createParser(): HarnessEventParser {
    return this.parser;
  }

  // /usage of the account logged in: a local command in print mode, with no model call. Nothing is
  // saved as a session, and the API key is left out so that the plan of the account is read.
  async readUsage({ binaryPath, cwd }: UsageInput): Promise<HarnessUsageReading> {
    const env = this.environment.without(process.env, { names: CLAUDE_ACCOUNT_ENV_REMOVED });
    const result = await this.processes.execFile({
      file: binaryPath,
      args: [
        '-p',
        '/usage',
        '--output-format',
        'json',
        '--no-session-persistence',
        '--strict-mcp-config',
      ],
      cwd,
      env,
      timeoutMs: CLAUDE_USAGE_TIMEOUT_MS,
    });
    if (result.code !== 0 && !result.stdout.trim()) {
      throw new ClaudeUsageError(
        `Claude Code could not read the usage: ${this.text.firstLine(result.stderr) || `exit code ${result.code}`}`,
      );
    }
    return this.usage.parseOutput(result.stdout);
  }
}

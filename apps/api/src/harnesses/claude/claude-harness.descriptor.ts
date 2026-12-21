import Anthropic from '@anthropic-ai/sdk';
import { Injectable } from '@nestjs/common';
import { HarnessDescriptor } from '../descriptors/harness-descriptor.port';
import type { HarnessCheckResult } from '@tillerly/runner/protocol/harnesses/harnesses.interface';
import type { ServerStatusQuery } from '../harnesses.interface';
import type { HarnessServerStatus } from '@tillerly/runner/protocol/harnesses/harnesses.types';
import {
  CLAUDE_COMMAND,
  CLAUDE_GUARANTEES,
  CLAUDE_HARNESS_KEY,
  CLAUDE_RESERVED_ENV_PREFIXES,
  CLAUDE_RULES_FILES,
} from '@tillerly/runner/protocol/harnesses/claude/claude.constants';
import { ClaudeServerNameUtils } from './utils/claude-server-name.utils';
import { ANTHROPIC_API_URL, API_KEY_CHECK_TIMEOUT_MS, API_KEY_VERDICTS } from './claude.constants';

// Claude Code as the API knows it: what it guarantees, and what a Runner's report of its servers says.
@Injectable()
export class ClaudeHarnessDescriptor extends HarnessDescriptor {
  readonly key = CLAUDE_HARNESS_KEY;
  readonly guarantees = CLAUDE_GUARANTEES;
  // /usage, read in print mode with no model call (ClaudeHarnessAdapter.readUsage).
  readonly readsUsage = true;
  readonly rulesFiles = CLAUDE_RULES_FILES;
  readonly reservedEnvPrefixes = CLAUDE_RESERVED_ENV_PREFIXES;

  // What a server's status in the report says, by status.
  private readonly serverMessages: Record<
    HarnessServerStatus,
    (name: string, binaryPath: string) => HarnessCheckResult
  > = {
    connected: (name) => ({ ok: true, message: `Connected through Claude Code (${name})` }),
    needs_login: (name, binaryPath) => ({
      ok: false,
      message: `${name} needs a login: run ${binaryPath}, use /mcp and log in to ${name}`,
    }),
    failed: (name, binaryPath) => ({
      ok: false,
      message: `${name} is not connected in Claude Code: run ${binaryPath} mcp list to see why`,
    }),
  };

  // An API key asked of Anthropic's API by listing its models — no model runs, no token is spent —,
  // through its official SDK given the key alone: no token, URL or retry of the environment's.
  async checkApiKey(apiKey: string, apiUrl: string | null): Promise<HarnessCheckResult> {
    const client = new Anthropic({
      apiKey,
      authToken: null,
      baseURL: apiUrl ?? ANTHROPIC_API_URL,
      maxRetries: 0,
      timeout: API_KEY_CHECK_TIMEOUT_MS,
    });
    return client.models.list({ limit: 1 }).then(
      () => ({ ok: true, message: API_KEY_VERDICTS.accepted }),
      (error: unknown) => this.keyVerdictOf(error),
    );
  }

  // What Anthropic's refusal says of the key, by the SDK's typed errors: refused (401, 403), out of
  // reach, or another answer; a key no header can carry (a line break, a character past 255), which the
  // SDK refuses before any request with a TypeError naming no key; any other failure is a fault, thrown.
  private keyVerdictOf(error: unknown): HarnessCheckResult {
    if (error instanceof TypeError) {
      return { ok: false, message: API_KEY_VERDICTS.unsendable };
    }
    if (error instanceof Anthropic.APIConnectionError) {
      return { ok: false, message: API_KEY_VERDICTS.unreachable(error.message) };
    }
    if (
      error instanceof Anthropic.AuthenticationError ||
      error instanceof Anthropic.PermissionDeniedError
    ) {
      return { ok: false, message: API_KEY_VERDICTS.refused(error.status) };
    }
    if (error instanceof Anthropic.APIError) {
      return { ok: false, message: API_KEY_VERDICTS.failed(error.status ?? 0) };
    }
    throw error;
  }

  // What a listed server says, by whether it is a claude.ai connector (D182): a session starts with
  // `--setting-sources ''`, which loads none of the servers `claude mcp list` also names — those of
  // `claude mcp add`, of the user's scope or a folder's —, however connected the list says they are.
  private readonly listedMessages: Record<
    `${boolean}`,
    (status: HarnessServerStatus, name: string, binaryPath: string) => HarnessCheckResult
  > = {
    true: (status, name, binaryPath) => this.serverMessages[status](name, binaryPath),
    false: (_status, name) => ({
      ok: false,
      message: `${name} is not a claude.ai connector: Claude Code's sessions load only the claude.ai connectors of its account, never a server added with claude mcp add. Store a credential here, or use a claude.ai connector`,
    }),
  };

  constructor(private readonly serverNames: ClaudeServerNameUtils) {
    super();
  }

  // Found by the prefix of its tools, as Claude Code tells two names apart: a connector known as
  // claude_ai_Datadog_2 is "claude.ai Datadog (2)" in the list. Only a claude.ai connector is one its
  // sessions load (D182).
  serverStatusOf({ servers, name, binaryPath }: ServerStatusQuery): HarnessCheckResult {
    const prefix = this.toolPrefixOf(name);
    const listed = servers.find((server) => this.toolPrefixOf(server.name) === prefix);
    return listed
      ? this.listedMessages[`${this.serverNames.isClaudeAiConnector(listed.name)}`](
          listed.status,
          name,
          binaryPath ?? CLAUDE_COMMAND,
        )
      : {
          ok: false,
          message: `Claude Code has no claude.ai connector named ${name}: connect it on claude.ai, or store a credential here`,
        };
  }

  toolPrefixOf(serverName: string): string {
    return this.serverNames.toolPrefixOf(serverName);
  }

  // mcp__<prefix>__<tool>, as ClaudePermissionsUtils writes a grant and Claude Code names a denial: the
  // tool after the server's prefix; null for another server's, or for the server's whole name.
  toolOf(serverName: string, harnessTool: string): string | null {
    const prefix = `mcp__${this.toolPrefixOf(serverName)}__`;
    return harnessTool.startsWith(prefix) ? harnessTool.slice(prefix.length) : null;
  }
}

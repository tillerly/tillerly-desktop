import { Inject, Injectable } from '@nestjs/common';
import type { TtlEntry } from '../../common/common.interface';
import { homedir } from 'node:os';
import { EnvironmentUtils } from '../../common/utils/environment.utils';
import { JsonFileService } from '../../common/json-file.service';
import { JsonUtils } from '../../common/utils/json.utils';
import { ProcessUtils } from '../../common/utils/process.utils';
import { RUNNER_CONFIG } from '../../config/config.constants';
import type { RunnerConfig } from '../../config/config.interface';
import {
  CLAUDE_ACCOUNT_ENV_REMOVED,
  CLAUDE_CHECK_TIMEOUT_MS,
  CLAUDE_SERVER_LINE,
  CLAUDE_SERVER_LIST_RETRY_MS,
  CLAUDE_SERVER_LIST_TIMEOUT_MS,
  CLAUDE_SERVER_LIST_TTL_MS,
  CLAUDE_SERVER_STATUSES,
  CLAUDE_UNKNOWN_ACCOUNT,
} from './claude.constants';
import type { HarnessServer } from '../../protocol/harnesses/harnesses.types';
import { accountSchema, unlistedServersSchema } from './claude.validators';
import { TtlCacheUtils } from '../../common/utils/ttl-cache.utils';

// The servers Claude Code loads by itself into every session, by the name it knows them by: the
// user's own (claude mcp add) and the claude.ai connectors of the account. Kept a day per binary and
// account — another login, or another config directory, has its own connectors — the reading
// shared by the sessions that start meanwhile. A list that cannot be read is none, read again after
// CLAUDE_SERVER_LIST_RETRY_MS: it hides servers, it never stops a session, and its timeout is waited
// for once, not by every session.
//
// `claude mcp list` prints only the servers it can draw (stdio, SSE, HTTP, claude.ai): a WebSocket
// server, one of another type, or one of the local scope of a session's folder is loaded but never
// listed. Those a session reports loaded unasked are remembered for the binary, and hidden from then
// on (LocalRunner restarts the session that met them) — across the Runner's restarts too, in
// <dataDir>/runner/unlisted-servers.json, so that no session after a restart starts twice for them.
@Injectable()
export class ClaudeServerListService {
  // Until when each list is read from here: a day after a reading, a while after a failure.
  private readonly lists = new Map<string, TtlEntry<Promise<string[]>>>();
  private remembered: Map<string, Set<string>> | null = null;

  constructor(
    private readonly processes: ProcessUtils,
    private readonly files: JsonFileService,
    @Inject(RUNNER_CONFIG) private readonly config: RunnerConfig,
    private readonly environments: EnvironmentUtils,
    private readonly json: JsonUtils,
    private readonly caches: TtlCacheUtils,
  ) {}

  async loadedBy(binaryPath: string, now = Date.now()): Promise<string[]> {
    const key = `${binaryPath}\n${await this.accountOf(binaryPath)}`;
    const names = this.caches.kept(this.lists, key, () => this.readOrNone(key, binaryPath, now), {
      ttlMs: CLAUDE_SERVER_LIST_TTL_MS,
      now,
    });
    return [...new Set([...(await names), ...this.unlistedBy(binaryPath)])];
  }

  // Never forgotten: hiding a server that is gone hides nothing. Kept on disk at once; a file that
  // cannot be written leaves them remembered while the process lives.
  async remember(binaryPath: string, names: readonly string[]): Promise<void> {
    const unlisted = this.unlisted();
    unlisted.set(binaryPath, new Set([...this.unlistedBy(binaryPath), ...names]));
    await this.files
      .write(
        this.config.unlistedServersPath,
        Object.fromEntries([...unlisted].map(([binary, servers]) => [binary, [...servers]])),
      )
      .catch(() => undefined);
  }

  // The servers a session of the binary reported loaded unasked: none before the first.
  private unlistedBy(binaryPath: string): ReadonlySet<string> {
    return this.unlisted().get(binaryPath) ?? new Set();
  }

  // Read from disk once, at the first session.
  private unlisted(): Map<string, Set<string>> {
    this.remembered ??= new Map(
      Object.entries(
        this.files.read(this.config.unlistedServersPath, unlistedServersSchema) ?? {},
      ).map(([binary, servers]) => [binary, new Set(servers)]),
    );
    return this.remembered;
  }

  // The names of `claude mcp list`, one server a line; its header and blank lines name none.
  namesOf(output: string): string[] {
    return this.serversOf(output).map((server) => server.name);
  }

  // The servers of `claude mcp list` with whether each is connected, read now: what the Runner
  // reports. A list that cannot be read throws: the Runner reports the servers as not
  // listed (null), and the API keeps the ones reported before.
  async listed(binaryPath: string): Promise<HarnessServer[]> {
    return this.serversOf(await this.output(binaryPath));
  }

  serversOf(output: string): HarnessServer[] {
    return output.split('\n').flatMap((line) => {
      const [, name, status] = CLAUDE_SERVER_LINE.exec(line.trim()) ?? [];
      return name && status ? [{ name, status: this.statusOf(status) }] : [];
    });
  }

  private statusOf(words: string): HarnessServer['status'] {
    return CLAUDE_SERVER_STATUSES.find(({ pattern }) => pattern.test(words))?.status ?? 'failed';
  }

  // A list that cannot be read is none, kept for CLAUDE_SERVER_LIST_RETRY_MS only.
  private readOrNone(key: string, binaryPath: string, now: number): Promise<string[]> {
    return this.read(binaryPath).catch(() =>
      this.caches.keep(this.lists, key, Promise.resolve([]), {
        ttlMs: CLAUDE_SERVER_LIST_RETRY_MS,
        now,
      }),
    );
  }

  private async read(binaryPath: string): Promise<string[]> {
    return this.namesOf(await this.output(binaryPath));
  }

  private async output(binaryPath: string): Promise<string> {
    const result = await this.processes.execFile({
      file: binaryPath,
      args: ['mcp', 'list'],
      cwd: homedir(),
      env: this.environment(),
      timeoutMs: CLAUDE_SERVER_LIST_TIMEOUT_MS,
    });
    if (result.code !== 0) {
      throw new Error(`claude mcp list exited ${result.code}`);
    }
    return result.stdout;
  }

  // Who is logged in, and where Claude Code keeps its configuration: what the list depends on. Read
  // at every session (a local command, no network), so that a new login is never served the list
  // of the one before. One that cannot be read is an account of its own.
  private async accountOf(binaryPath: string): Promise<string> {
    const result = await this.processes
      .execFile({
        file: binaryPath,
        args: ['auth', 'status', '--json'],
        cwd: homedir(),
        env: this.environment(),
        timeoutMs: CLAUDE_CHECK_TIMEOUT_MS,
      })
      .catch(() => null);
    const account = this.json.parseText({ text: result?.stdout ?? '', schema: accountSchema });
    return account
      ? [account.configDirectory, account.authMethod, account.email, account.orgId]
          .map((part) => part ?? '')
          .join('|')
      : CLAUDE_UNKNOWN_ACCOUNT;
  }

  // The environment of a command that uses the account login (CLAUDE_ACCOUNT_ENV_REMOVED).
  private environment(): NodeJS.ProcessEnv {
    return this.environments.without(process.env, { names: CLAUDE_ACCOUNT_ENV_REMOVED });
  }
}

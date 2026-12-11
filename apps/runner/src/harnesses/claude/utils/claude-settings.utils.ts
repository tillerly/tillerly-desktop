import { Injectable } from '@nestjs/common';
import type { HarnessSandbox } from '../../harnesses.interface';
import { OPEN_NETWORK } from '../claude.constants';
import type {
  ClaudeSandboxSettings,
  ClaudeSettings,
  ClaudeSettingsInput,
} from '../claude.interface';
import { ClaudeFileRulesUtils } from './claude-file-rules.utils';
import { ClaudePermissionsUtils } from './claude-permissions.utils';

// The settings file of a session: its policy as Claude Code's permissions, the servers of the
// repository's .mcp.json turned off, no hook and no skill's inline shell (the only source of
// settings, `--setting-sources ""`), no CLAUDE.md import of a file it may not read, and Claude
// Code's sandbox for a confined one. The sandbox never lets a session run unconfined when it cannot
// start (failIfUnavailable), and no command leaves it but those its member's Policy names
// (excludedCommands, D153) and those its member allows when it asks: a confined session's command
// may be retried outside it (allowUnsandboxedCommands on), which no rule allows, so Claude Code
// asks its permission prompt tool, the Runner's ask_permission (D154) — git never, a fixed limit of
// the Runner's: git runs in it (D86), and what needs the code host is a tool of the Runner's. A
// command inside it runs with no prompt when its sandbox approves the commands (a confined shell),
// under the deny rules still; else only when its rules allow it (the planner's git history, D88). A
// confined session's network goes through the Runner's proxy of the session (D133), given as both
// its HTTP and its SOCKS proxy, which refuses what it never reaches; the planner's reaches no host
// (deniedDomains `*`, Claude Code's own proxy). Where it never writes nor reads is the session's
// one table of rules (D176), written as the sandbox's denyWrite and denyRead and as the
// permissions' Edit and Read from the same rows (ClaudeFileRulesUtils): the sandbox confines Bash
// only.
@Injectable()
export class ClaudeSettingsUtils {
  constructor(
    private readonly permissions: ClaudePermissionsUtils,
    private readonly fileRules: ClaudeFileRulesUtils,
  ) {}

  of({
    policy,
    denials,
    clones,
    sandbox,
    harnessServers,
    projectServers,
  }: ClaudeSettingsInput): ClaudeSettings {
    return {
      permissions: this.permissions.of({
        policy,
        denials,
        clones,
        harnessServers,
        outsideCommands: sandbox?.outsideCommands ?? [],
      }),
      disabledMcpjsonServers: Array.from(projectServers),
      disableAllHooks: true,
      disableSkillShellExecution: true,
      claudeMdExcludes: this.fileRules.memoryExcludesOf(denials),
      sandbox: sandbox ? this.sandboxOf(sandbox, denials) : undefined,
    };
  }

  private sandboxOf(
    { writable, unreachable, proxyPort, approvesCommands, outsideCommands }: HarnessSandbox,
    denials: ClaudeSettingsInput['denials'],
  ): ClaudeSandboxSettings {
    const denied = this.fileRules.sandboxOf(denials);
    return {
      enabled: true,
      failIfUnavailable: true,
      autoAllowBashIfSandboxed: approvesCommands,
      // A confined session's commands may ask to leave it (D154): the one whose sandbox approves them.
      allowUnsandboxedCommands: approvesCommands,
      excludedCommands: outsideCommands.map((command) =>
        this.permissions.commandPatternOf(command),
      ),
      network: {
        allowedDomains: Array.from(OPEN_NETWORK),
        deniedDomains: unreachable,
        allowAllUnixSockets: false,
        httpProxyPort: proxyPort ?? undefined,
        socksProxyPort: proxyPort ?? undefined,
      },
      filesystem: {
        allowWrite: writable,
        denyWrite: denied.denyWrite,
        denyRead: denied.denyRead,
      },
    };
  }
}

import { Injectable } from '@nestjs/common';
import type { FileAccess, GitAccess, McpGrant } from '../../../protocol/harnesses/harnesses.types';
import {
  CLAUDE_COMMANDS_NEVER,
  CLAUDE_FILE_RULES,
  CLAUDE_GIT_RULES,
  CLAUDE_NEVER,
  CLAUDE_SHELL_RULES,
} from '../claude.constants';
import type { ClaudePermissions, ClaudePermissionsInput, ClaudeRules } from '../claude.interface';
import { ClaudeFileRulesUtils } from './claude-file-rules.utils';
import { ClaudeServerNameUtils } from './claude-server-name.utils';

// An agent's policy in Claude Code's words: the rules of its files, its shell and its git, the tools
// of the MCP servers it is granted under the names Claude Code gives them, and its table of rules —
// where no tool of it writes or reads, the same rows its sandbox holds its commands to (D176; an
// absolute path is written //path) —, and the commands no agent runs (`security`).
@Injectable()
export class ClaudePermissionsUtils {
  // What no tool writes in the clones a session works from: a session that only reads is refused
  // every edit already.
  private readonly cloneFileRules: Record<FileAccess, (clones: readonly string[]) => ClaudeRules> =
    {
      read: () => ({}),
      edit_worktrees: (clones) => ({ deny: this.cloneEditsOf(clones) }),
    };

  constructor(
    private readonly names: ClaudeServerNameUtils,
    private readonly fileRules: ClaudeFileRulesUtils,
  ) {}

  of({
    policy,
    denials,
    clones,
    harnessServers,
    outsideCommands,
  }: ClaudePermissionsInput): ClaudePermissions {
    const parts: ClaudeRules[] = [
      CLAUDE_FILE_RULES[policy.files],
      this.cloneFileRules[policy.files](clones),
      CLAUDE_SHELL_RULES[policy.shell][policy.git.access],
      CLAUDE_GIT_RULES[policy.git.access],
      { allow: this.gitCommandsOf(policy.git) },
      { allow: policy.mcp.flatMap((grant) => this.toolsOf(grant)) },
      // A command its member's Policy runs outside the sandbox (D153): no sandbox approves it, its rule
      // does — for each part of a compound command, which Claude Code checks one by one.
      { allow: outsideCommands.map((command) => `Bash(${this.commandPatternOf(command)})`) },
      { deny: CLAUDE_NEVER.concat(CLAUDE_COMMANDS_NEVER, this.fileRules.permissionsOf(denials)) },
      { deny: this.ungrantedOf(harnessServers, policy.mcp) },
    ];
    // The first part's that has one: never an empty one.
    const defaultMode = parts.find((part) => part.defaultMode)?.defaultMode;
    return {
      defaultMode,
      allow: Array.from(new Set(parts.flatMap((part) => part.allow ?? []))),
      deny: Array.from(new Set(parts.flatMap((part) => part.deny ?? []))),
    };
  }

  // Everything under each clone, by its absolute path (//path/**), never ./**: Claude Code reads ./
  // from the current directory, which a `cd` moves — into a worktree, whose edits it would then
  // refuse, while the clone's were let through. An Edit rule covers every tool that writes a file
  // (Claude Code ignores a Write(path) rule, and says so).
  private cloneEditsOf(clones: readonly string[]): string[] {
    return clones.map((clone) => `Edit(/${clone}/**)`);
  }

  // The git commands the policy lets the agent run (D137): a session reading the history runs
  // each through -C, the commands the API named; the others run none of their own. CLAUDE_GIT_RULES
  // denies the known writes whatever is named — a deny wins over an allow —, and the sandbox, which
  // writes nothing, holds the rest (D88).
  private gitCommandsOf(git: GitAccess): string[] {
    switch (git.access) {
      case 'history':
        return git.commands.map((command) => `Bash(git -C * ${command} *)`);
      case 'none':
      case 'own_branches':
        return [];
      default: {
        const exhaustive: never = git;
        return exhaustive;
      }
    }
  }

  // A command exactly as its rule writes it, never followed by another argument (D153): Claude Code
  // reads a pattern with neither `:*` nor `*` as an exact command (2.1.280, read in its binary). A
  // prefix would let the agent add a flag that has the program run what a file of the sandbox names
  // (`kubectl … --kubeconfig=`), outside it.
  commandPatternOf(command: string): string {
    return command;
  }

  // mcp__<server>__<tool> for each tool, or mcp__<server> for all of them.
  private toolsOf(grant: McpGrant): string[] {
    const prefix = `mcp__${this.prefixOf(grant)}`;
    return grant.tools === null ? [prefix] : grant.tools.map((tool) => `${prefix}__${tool}`);
  }

  // The server under the name Claude Code knows it by when it authorizes it, else the key it has in
  // the session's MCP config.
  private prefixOf({ server, harnessName }: McpGrant): string {
    return harnessName === null ? server : this.names.toolPrefixOf(harnessName);
  }

  // Every server Claude Code loads by itself that the session is not granted, denied whole: a denied
  // server's tools are not offered to the agent at all (verified on 2.1.280), so it never reaches
  // for a connector of the member's account that resembles its own (a claude.ai "Atlassian MCP"
  // beside the Atlassian server it is granted).
  private ungrantedOf(servers: readonly string[], grants: readonly McpGrant[]): string[] {
    const granted = new Set(grants.map((grant) => this.prefixOf(grant)));
    return servers
      .map((name) => this.names.toolPrefixOf(name))
      .filter((prefix) => !granted.has(prefix))
      .map((prefix) => `mcp__${prefix}`);
  }
}

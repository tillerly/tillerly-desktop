import { describe, expect, test } from 'vitest';
import { ACTOR_PROFILES } from '../../src/actors/actor-definitions.constants';
import { CLAUDE_GIT_RULES } from '@runner/src/harnesses/claude/claude.constants';
import type { ClaudePermissions } from '@runner/src/harnesses/claude/claude.interface';
import { ClaudePermissionsUtils } from '@runner/src/harnesses/claude/utils/claude-permissions.utils';
import { ClaudeServerNameUtils } from '@runner/src/harnesses/claude/utils/claude-server-name.utils';
import type { AgentPolicy, McpGrant } from '@tillerly/runner/protocol/harnesses/harnesses.types';
import type { ActorType } from '../../src/actors/actors.types';
import { ClaudeFileRulesUtils } from '@runner/src/harnesses/claude/utils/claude-file-rules.utils';
import type { FileDenial } from '@runner/src/harnesses/harnesses.interface';

// `ClaudePermissionsUtils` of the Runner, through `@runner/*`: each actor's policy in Claude Code's
// rules, the planner's checked by the commands they let run, matched as Claude Code matches them.
// The triage calls its tools and runs no command; the planner reads git's history and is refused a
// write or an option behind it, the Runner's fixed limit winning over the commands a policy names
// (D137); the resolver edits with no prompt but never under its clone, named by its absolute path,
// and no rule speaks of git (D86); a server Claude Code loads by itself and the session is not
// granted denied whole; a grant of every tool allows the server whole.
const permissions = new ClaudePermissionsUtils(
  new ClaudeServerNameUtils(),
  new ClaudeFileRulesUtils(),
);
// What no agent uses, and the commands that read the member's login from the keychain no agent runs
// (D176, D213): `security`, git's credential and its helpers, the code hosts' CLIs' logins.
const NEVER = [
  'NotebookEdit',
  'WebFetch',
  'WebSearch',
  'Bash(security)',
  'Bash(security *)',
  'Bash(*/security)',
  'Bash(*/security *)',
  'Bash(git credential *)',
  'Bash(git credential-*)',
  'Bash(git-credential-*)',
  'Bash(*/git-credential-*)',
  'Bash(git-credential-* *)',
  'Bash(*/git-credential-* *)',
  'Bash(gh auth *)',
  'Bash(*/gh auth *)',
  'Bash(glab auth *)',
  'Bash(*/glab auth *)',
];
// A clone's ignored file and every .env, in any folder of the machine (D113): rows of the session's
// table of rules (D176).
const denials: FileDenial[] = [
  { access: 'read', scope: 'path', target: '/repos/checkout/.env.local' },
  { access: 'read', scope: 'name', target: '.env' },
];
const HIDDEN = [
  'Read(//repos/checkout/.env.local)',
  'Read(//repos/checkout/.env.local/**)',
  'Read(//**/.env)',
  'Read(//**/.env/**)',
];
const CLONE = '/repos/checkout';

const workflow = (...tools: string[]): McpGrant => ({
  server: 'workflow',
  harnessName: null,
  tools,
});

// An agent's policy, as its profile states it, granted these servers.
const policyOf = (actor: ActorType, mcp: McpGrant[]): AgentPolicy => {
  const profile = ACTOR_PROFILES[actor].policy;
  return { files: profile.files, shell: profile.shell, git: profile.git, mcp };
};

// Whether Claude Code runs a Bash command under these permissions, as it matches a rule: the whole
// command, `*` standing for any text, arguments included; a deny wins over an allow.
const matches = (rules: readonly string[], command: string) =>
  rules.some((rule) => {
    const pattern = /^Bash\((.*)\)$/.exec(rule)?.[1];
    return (
      pattern !== undefined &&
      new RegExp(
        `^${pattern
          .split('*')
          .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
          .join('.*')}$`,
      ).test(command)
    );
  });
const runs = ({ allow, deny }: ClaudePermissions, command: string) =>
  matches(allow, command) && !matches(deny, command);

const resolver = permissions.of({
  policy: policyOf('resolver', [workflow('claim_ticket')]),
  denials,
  clones: [CLONE],
  harnessServers: [],
  outsideCommands: [],
});
const planner = permissions.of({
  policy: policyOf('planner', [workflow('get_plan')]),
  denials,
  clones: [CLONE],
  harnessServers: [],
  outsideCommands: [],
});

describe("ClaudePermissionsUtils.of: an agent's policy in Claude Code's words", () => {
  test('Given the triage, when its permissions are written, then it calls its tools, runs no command, edits nothing, and reads no local secret', () => {
    expect(
      permissions.of({
        policy: policyOf('triage', [
          workflow('report_created_ticket'),
          { server: 'atlassian', harnessName: 'Atlassian', tools: ['createJiraIssue'] },
          {
            server: 'datadog',
            harnessName: 'claude.ai Datadog',
            tools: ['search_datadog_logs'],
          },
        ]),
        denials,
        clones: [CLONE],
        harnessServers: [],
        outsideCommands: [],
      }),
    ).toStrictEqual({
      // No mode of its own: Claude Code's default, the key left out of the file.
      defaultMode: undefined,
      allow: [
        'mcp__workflow__report_created_ticket',
        'mcp__Atlassian__createJiraIssue',
        'mcp__claude_ai_Datadog__search_datadog_logs',
      ],
      deny: ['Edit', 'Write', 'Bash'].concat(NEVER, HIDDEN),
    });
  });

  test('Given the planner, when its permissions are written, then it reads the git history and nothing else of the shell, with no Bash denied outright', () => {
    expect(planner).toStrictEqual({
      // No mode of its own: Claude Code's default, the key left out of the file.
      defaultMode: undefined,
      allow: [
        'Bash(git -C * log *)',
        'Bash(git -C * show *)',
        'Bash(git -C * grep *)',
        'Bash(git -C * ls-files *)',
        'mcp__workflow__get_plan',
      ],
      deny: ['Edit', 'Write'].concat(CLAUDE_GIT_RULES.history.deny ?? [], NEVER, HIDDEN),
    });
  });

  test("Given a policy reading the history by commands the API names, when they include a write and an option no session asks git, then each named read runs, and the write and the option stay refused: the Runner's fixed limit wins (D137)", () => {
    const named = permissions.of({
      policy: {
        files: 'read',
        shell: 'none',
        git: { access: 'history', commands: ['log', 'blame', 'push', 'config'] },
        mcp: [],
      },
      denials,
      clones: [CLONE],
      harnessServers: [],
      outsideCommands: [],
    });

    expect(runs(named, `git -C ${CLONE} blame src/cart.ts`)).toBe(true);
    expect(runs(named, `git -C ${CLONE} log --oneline`)).toBe(true);
    expect(runs(named, `git -C ${CLONE} show HEAD`)).toBe(false);
    expect(runs(named, `git -C ${CLONE} push origin main`)).toBe(false);
    expect(runs(named, `git -C ${CLONE} config alias.x '!sh'`)).toBe(false);
    expect(runs(named, `git -C ${CLONE} log --output=/tmp/out`)).toBe(false);
  });

  test.each([
    `git -C ${CLONE} log --oneline -20`,
    `git -C ${CLONE} show HEAD:src/cart.ts`,
    `git -C ${CLONE} grep -n createOrder`,
    `git -C ${CLONE} ls-files src`,
    `git -C ${CLONE} grep -F 'a.b(' -- src`,
    `git -C ${CLONE} log -S createOrder --oneline`,
  ])('Given the planner, when it reads the history (%s), then the command runs', (command) => {
    expect(runs(planner, command)).toBe(true);
  });

  test.each([
    ['cleans the clone behind a word of the history', `git -C ${CLONE} clean -fdx log .`],
    ['resets it', `git -C ${CLONE} reset --hard log`],
    ['commits in it', `git -C ${CLONE} commit -am log x`],
    ['writes a configuration that runs a program', `git -C ${CLONE} config alias.x log`],
    ['writes a file anywhere', `git -C ${CLONE} log --output=/home/dev/.zshrc -1`],
    ['runs a pager it names', `git -C ${CLONE} grep -Osh x`],
    ['reads a file git ignores', `git -C ${CLONE} grep --no-index SECRET -- .env`],
  ])('Given the planner, when it %s, then the command is refused', (_, command) => {
    expect(runs(planner, command)).toBe(false);
  });

  test("Given a resolver, when its permissions are written, then it edits with no prompt but never its clone, and no rule speaks of git: its git runs in the sandbox, and what needs the code host is a tool of the Runner's (D86)", () => {
    expect(resolver).toStrictEqual({
      defaultMode: 'acceptEdits',
      allow: ['mcp__workflow__claim_ticket'],
      deny: ['Edit(//repos/checkout/**)'].concat(NEVER, HIDDEN),
    });
  });

  test('Given a resolver whose session changed directory into its worktree, when its permissions are read, then no file rule depends on the current directory: the clones are named by their absolute paths, and the worktrees beside them by none', () => {
    const { deny } = permissions.of({
      policy: policyOf('resolver', []),
      denials: [],
      clones: [CLONE, '/repos/payments'],
      harnessServers: [],
      outsideCommands: [],
    });
    const fileRules = deny.filter((rule) => /^(Edit|Write)\(/.test(rule));

    expect(fileRules).toStrictEqual(['Edit(//repos/checkout/**)', 'Edit(//repos/payments/**)']);
    expect(fileRules.some((rule) => rule.includes('./') || rule.includes('worktrees'))).toBe(false);
  });

  test('Given the servers Claude Code loads by itself, when a session’s permissions are written, then every one it is not granted is denied whole, and those it is granted, by their harness name or their key, are not', () => {
    const { deny, allow } = permissions.of({
      policy: policyOf('resolver', [
        workflow('claim_ticket'),
        { server: 'atlassian', harnessName: 'Atlassian', tools: ['getJiraIssue'] },
        { server: 'datadog', harnessName: 'claude_ai_Datadog', tools: ['search_datadog_logs'] },
      ]),
      denials: [],
      clones: [],
      harnessServers: [
        'Atlassian',
        'claude.ai Atlassian MCP',
        'claude.ai Datadog',
        'claude.ai Datadog (2)',
        'claude.ai Acme Developer',
        'workflow',
      ],
      outsideCommands: [],
    });

    // A second Datadog connector is denied by the name Claude Code gives it, claude_ai_Datadog_2:
    // claude_ai_Datadog__2_ would read as the tool `2_` of the granted claude_ai_Datadog.
    expect(deny.filter((rule) => rule.startsWith('mcp__'))).toStrictEqual([
      'mcp__claude_ai_Atlassian_MCP',
      'mcp__claude_ai_Datadog_2',
      'mcp__claude_ai_Acme_Developer',
    ]);
    expect(allow).toContain('mcp__Atlassian__getJiraIssue');
  });

  test('Given a grant of every tool of a server, when it is written, then the server is allowed whole', () => {
    expect(
      permissions.of({
        policy: policyOf('resolver', [{ server: 'buildkite-mcp', harnessName: null, tools: null }]),
        denials: [],
        clones: [],
        harnessServers: [],
        outsideCommands: [],
      }).allow,
    ).toContain('mcp__buildkite-mcp');
  });
});

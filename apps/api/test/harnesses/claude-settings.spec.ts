import { describe, expect, test } from 'vitest';
import { ACTOR_PROFILES } from '../../src/actors/actor-definitions.constants';
import { ClaudePermissionsUtils } from '@runner/src/harnesses/claude/utils/claude-permissions.utils';
import { ClaudeServerNameUtils } from '@runner/src/harnesses/claude/utils/claude-server-name.utils';
import { ClaudeSettingsUtils } from '@runner/src/harnesses/claude/utils/claude-settings.utils';
import { ClaudeFileRulesUtils } from '@runner/src/harnesses/claude/utils/claude-file-rules.utils';
import type { FileDenial } from '@runner/src/harnesses/harnesses.interface';

// `ClaudeSettingsUtils` of the Runner, through `@runner/*`: a session's `settings.json`. Not
// confined, its permissions and the repository's servers turned off, each by name, nothing else;
// confined, Claude Code's sandbox on, never skipped, its network through the Runner's proxy (D133),
// no Unix socket (D160), a command retried outside it asked through the Runner's permission prompt
// tool (D154); a sandbox of git's history approving no command and reaching no host; a command the
// member's Policy runs outside the sandbox excluded from it, exactly as written (D153).
const fileRules = new ClaudeFileRulesUtils();
const settings = new ClaudeSettingsUtils(
  new ClaudePermissionsUtils(new ClaudeServerNameUtils(), fileRules),
  fileRules,
);
// A session's table of rules (D176): written as its sandbox's and as its permissions.
const DENIALS: FileDenial[] = [
  { access: 'write', scope: 'path', target: '/home/dev/.ssh' },
  { access: 'write', scope: 'name', target: '.git' },
  { access: 'read', scope: 'path', target: '/home/dev/.ssh' },
  { access: 'read', scope: 'path', target: '/repos/checkout/.env.local' },
  { access: 'read', scope: 'name', target: '.env' },
];
const policy = { ...ACTOR_PROFILES.resolver.policy, mcp: [] };

describe("ClaudeSettingsUtils.of: a session's settings file", () => {
  test('Given a session whose commands are not confined, when its settings are written, then they hold its permissions and the repository servers turned off, nothing else', () => {
    // As the settings file holds it.
    expect(
      Object.keys(
        JSON.parse(
          JSON.stringify(
            settings.of({
              policy,
              denials: [],
              clones: [],
              harnessServers: [],
              projectServers: [],
              sandbox: null,
            }),
          ),
        ) as object,
      ),
    ).toStrictEqual([
      'permissions',
      'disabledMcpjsonServers',
      'disableAllHooks',
      'disableSkillShellExecution',
      'claudeMdExcludes',
    ]);
  });

  test("Given servers in the repository's .mcp.json, when the settings are written, then each is turned off by name", () => {
    expect(
      settings.of({
        policy,
        denials: [],
        clones: [],
        harnessServers: [],
        projectServers: ['postgres', 'jira'],
        sandbox: null,
      }).disabledMcpjsonServers,
    ).toStrictEqual(['postgres', 'jira']);
  });

  test("Given a confined session, when its settings are written, then Claude Code's sandbox is on, never skipped, left by no command its rules allow — git neither (D86) — but one retried outside it, which no rule allows and its member is asked for through the Runner's permission prompt tool (D154), its commands approved inside it, the network through the Runner's proxy of the session as both its HTTP and SOCKS proxy (D133) beside the hosts it never reaches (D87), no Unix socket — never the Runner's control socket, whose writes answer for the machine (D160) —, its table of rules as its paths as given and a name denied writing and one denied reading in every folder (D113, D176)", () => {
    expect(
      settings.of({
        policy,
        denials: DENIALS,
        clones: [],
        harnessServers: [],
        projectServers: [],
        sandbox: {
          writable: ['/repos/checkout.tickets/slot-1'],
          unreachable: ['bitbucket.org', '*.bitbucket.org'],
          proxyPort: 51_234,
          approvesCommands: true,
          outsideCommands: [],
        },
      }).sandbox,
    ).toStrictEqual({
      enabled: true,
      failIfUnavailable: true,
      autoAllowBashIfSandboxed: true,
      allowUnsandboxedCommands: true,
      excludedCommands: [],
      network: {
        allowedDomains: ['*'],
        deniedDomains: ['bitbucket.org', '*.bitbucket.org'],
        allowAllUnixSockets: false,
        httpProxyPort: 51_234,
        socksProxyPort: 51_234,
      },
      filesystem: {
        allowWrite: ['/repos/checkout.tickets/slot-1'],
        denyWrite: ['/home/dev/.ssh', '/**/.git'],
        denyRead: ['/home/dev/.ssh', '/repos/checkout/.env.local', '/**/.env'],
      },
    });
  });

  test("Given a session whose commands only read git's history, when its settings are written, then its sandbox approves none of them — its rules do —, none is retried outside it (D154), and it reaches no host through Claude Code's own proxy, given no port of the Runner's (D88, D133)", () => {
    const sandbox = settings.of({
      policy,
      denials: [],
      clones: [],
      harnessServers: [],
      projectServers: [],
      sandbox: {
        writable: [],
        unreachable: ['*'],
        proxyPort: null,
        approvesCommands: false,
        outsideCommands: [],
      },
    }).sandbox;

    expect(sandbox).toMatchObject({
      autoAllowBashIfSandboxed: false,
      allowUnsandboxedCommands: false,
    });
    // As the settings file holds it.
    expect(JSON.parse(JSON.stringify(sandbox)).network).toStrictEqual({
      allowedDomains: ['*'],
      deniedDomains: ['*'],
      allowAllUnixSockets: false,
    });
  });

  test("Given a command its member's Policy runs outside the sandbox (D153), when its settings are written, then Claude Code excludes the command, exactly as written, from the sandbox — a compound command leaves it only when each part is one — and a rule allows it, which no sandbox approves", () => {
    const written = settings.of({
      policy,
      denials: [],
      clones: [],
      harnessServers: [],
      projectServers: [],
      sandbox: {
        writable: ['/repos/checkout.tickets/slot-1'],
        unreachable: [],
        proxyPort: 51_234,
        approvesCommands: true,
        outsideCommands: ['gcloud auth print-access-token'],
      },
    });

    expect(written.sandbox).toMatchObject({
      allowUnsandboxedCommands: true,
      excludedCommands: ['gcloud auth print-access-token'],
    });
    // Exactly as written: Claude Code reads a pattern with neither `:*` nor `*` as one command, so the
    // agent cannot add a flag to it outside the sandbox.
    expect(written.permissions.allow).toContain('Bash(gcloud auth print-access-token)');
    expect(written.permissions.allow).not.toContain('Bash(gcloud auth print-access-token:*)');
  });
});

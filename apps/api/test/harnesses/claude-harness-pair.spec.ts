import { ClaudeVersionUtils } from '@runner/src/harnesses/claude/utils/claude-version.utils';
import { ClaudeGuidanceUtils } from '@runner/src/harnesses/claude/utils/claude-guidance.utils';
import { OptionalUtils } from '@runner/src/common/utils/optional.utils';
import { ClaudeExternalImportsUtils } from '@runner/src/harnesses/claude/utils/claude-external-imports.utils';
import { describe, expect, test } from 'vitest';
import { ClaudeHarnessAdapter } from '@runner/src/harnesses/claude/claude-harness.adapter';
import type { ClaudeBinaryUtils } from '@runner/src/harnesses/claude/utils/claude-binary.utils';
import type { ClaudeEventParserUtils } from '@runner/src/harnesses/claude/utils/claude-event-parser.utils';
import type { ClaudeProjectServersUtils } from '@runner/src/harnesses/claude/utils/claude-project-servers.utils';
import type { ClaudeServerListService } from '@runner/src/harnesses/claude/claude-server-list.service';
import type { ClaudeSettingsUtils } from '@runner/src/harnesses/claude/utils/claude-settings.utils';
import type { ClaudeUsageUtils } from '@runner/src/harnesses/claude/utils/claude-usage.utils';
import type { ProcessUtils } from '@runner/src/common/utils/process.utils';
import { EnvironmentUtils } from '@runner/src/common/utils/environment.utils';
import { ClaudeServerNameUtils as RunnerServerNameUtils } from '@runner/src/harnesses/claude/utils/claude-server-name.utils';
import { ClaudePermissionsUtils } from '@runner/src/harnesses/claude/utils/claude-permissions.utils';
import { ClaudeFileRulesUtils } from '@runner/src/harnesses/claude/utils/claude-file-rules.utils';
import type { McpGrant } from '@tillerly/runner/protocol/harnesses/harnesses.types';
import { ACTOR_PROFILES } from '../../src/actors/actor-definitions.constants';
import { TextUtils } from '@runner/src/common/utils/text.utils';
import { JsonUtils } from '@runner/src/common/utils/json.utils';
import { ClaudeHarnessDescriptor } from '../../src/harnesses/claude/claude-harness.descriptor';
import { ClaudeServerNameUtils } from '../../src/harnesses/claude/utils/claude-server-name.utils';

// The two halves of one harness, in two packages: the adapter the Runner runs, and the descriptor the
// API schedules on. Each package states Claude Code's name rule for its own use; this holds them
// together.
const adapter = new ClaudeHarnessAdapter(
  {} as ProcessUtils,
  {} as ClaudeBinaryUtils,
  {} as ClaudeEventParserUtils,
  {} as ClaudeUsageUtils,
  new RunnerServerNameUtils(),
  {} as ClaudeSettingsUtils,
  {} as ClaudeServerListService,
  {} as ClaudeProjectServersUtils,
  new EnvironmentUtils(),
  new TextUtils(),
  new JsonUtils(),
  new ClaudeVersionUtils(),
  new ClaudeGuidanceUtils(),
  new OptionalUtils(),
  new ClaudeExternalImportsUtils(new OptionalUtils()),
);

describe('ClaudeHarnessAdapter and ClaudeHarnessDescriptor: one harness, told twice', () => {
  test('Given the adapter the Runner runs and the descriptor the API schedules on, when they are compared, then they name the same harness, and the descriptor says the usage is read exactly when the adapter reads it', () => {
    const descriptor = new ClaudeHarnessDescriptor(new ClaudeServerNameUtils());

    expect(descriptor.key).toBe(adapter.key);
    // The variables a secret never sets, refused by the API and by the Runner alike (D225).
    expect(descriptor.reservedEnvPrefixes).toEqual(adapter.reservedEnvPrefixes);
    expect(descriptor.readsUsage).toBe(typeof adapter.readUsage === 'function');
  });

  test.each([
    ['a server of its own', 'atlassian'],
    ['a claude.ai connector, with a space and a parenthesis', 'claude.ai Datadog (2)'],
    ['a name with dots and spaces', 'my server.v2'],
  ])(
    "Given %s, when each package names its tools, then the API and the Runner say the same prefix: Claude Code's rule, stated in both",
    (_case, name) => {
      expect(new ClaudeServerNameUtils().toolPrefixOf(name)).toBe(
        new RunnerServerNameUtils().toolPrefixOf(name),
      );
    },
  );

  test.each<[string, McpGrant]>([
    [
      'a server stored with a credential, under its key',
      { server: 'atlassian', harnessName: null, tools: ['createJiraIssue', 'getJiraIssue'] },
    ],
    [
      'a claude.ai connector, under the name Claude Code knows it by',
      {
        server: 'datadog-ai',
        harnessName: 'claude.ai Datadog (2)',
        tools: ['search_datadog_logs'],
      },
    ],
  ])(
    "Given %s, when the Runner's permissions grant its tools and the descriptor reads them back (D155), then each is the tool granted, by the same server's name",
    (_case, grant) => {
      const descriptor = new ClaudeHarnessDescriptor(new ClaudeServerNameUtils());
      const policy = ACTOR_PROFILES.planner.policy;
      const written = new ClaudePermissionsUtils(
        new RunnerServerNameUtils(),
        new ClaudeFileRulesUtils(),
      ).of({
        policy: { files: policy.files, shell: policy.shell, git: policy.git, mcp: [grant] },
        denials: [],
        clones: [],
        harnessServers: [],
        outsideCommands: [],
      });
      const serverName = grant.harnessName ?? grant.server;

      expect(
        written.allow
          .filter((rule) => rule.startsWith('mcp__'))
          .map((rule) => descriptor.toolOf(serverName, rule)),
      ).toEqual(grant.tools);
    },
  );
});

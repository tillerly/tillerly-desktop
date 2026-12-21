import { describe, expect, test } from 'vitest';
import { CLAUDE_GUARANTEES } from '@tillerly/runner/protocol/harnesses/claude/claude.constants';
import type { HarnessCheckResult } from '@tillerly/runner/protocol/harnesses/harnesses.interface';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { ConnectorNamesUtils } from '../../src/connectors/utils/connector-names.utils';
import { ClaudeHarnessDescriptor } from '../../src/harnesses/claude/claude-harness.descriptor';
import { ClaudeServerNameUtils } from '../../src/harnesses/claude/utils/claude-server-name.utils';
import { HarnessDescriptor } from '../../src/harnesses/descriptors/harness-descriptor.port';
import { HarnessDescriptors } from '../../src/harnesses/descriptors/harness-descriptors';
import type { SessionPolicyGrants } from '../../src/policies/policies.interface';
import { PolicyRefusalsUtils } from '../../src/policies/utils/policy-refusals.utils';
import type { DeniedToolFact, RefusedHostFact } from '../../src/runs/refusals/refusals.interface';
import { connectorViewOf } from './policy-fixtures';

// What an agent's sessions were refused that a rule of the member's can allow (D155): a denied
// tool read back on the server of one of their connectors, a refused host a destination can name —
// and neither when their Policy allows it already.

// Another harness, which names a server's tools <server>/<tool>.
class SlashHarnessDescriptor extends HarnessDescriptor {
  readonly key = 'slash';
  readonly guarantees = CLAUDE_GUARANTEES;
  readonly readsUsage = false;
  readonly rulesFiles = '';
  readonly reservedEnvPrefixes = [];

  serverStatusOf(): HarnessCheckResult {
    return { ok: false, message: 'not asked' };
  }

  toolPrefixOf(serverName: string): string {
    return serverName;
  }

  toolOf(serverName: string, harnessTool: string): string | null {
    const prefix = `${serverName}/`;
    return harnessTool.startsWith(prefix) ? harnessTool.slice(prefix.length) : null;
  }
}

const refusals = new PolicyRefusalsUtils(
  new ConnectorNamesUtils(
    new HarnessDescriptors([new ClaudeHarnessDescriptor(new ClaudeServerNameUtils())]),
  ),
  new OptionalUtils(),
);

// Stored with a credential: its server is its key in the session.
const ATLASSIAN = connectorViewOf({ id: 'c-atlassian', key: 'atlassian', name: 'Atlassian' });
// Authorized by Claude Code: its server is the name Claude Code knows it by.
const DATADOG = connectorViewOf({
  id: 'c-datadog',
  key: 'datadog-ai',
  name: 'claude.ai Datadog',
  authMode: 'harness',
});
const ACME = connectorViewOf({ id: 'c-acme', key: 'acme' });
// A server whose name begins with another's: acme's tools are mcp__acme__*, its mcp__acme__docs__*.
const ACME_DOCS = connectorViewOf({
  id: 'c-acme-docs',
  key: 'acme-docs',
  authMode: 'harness',
  harnessServerName: 'acme__docs',
});
const CONNECTORS = [ATLASSIAN, DATADOG, ACME, ACME_DOCS];

const NOTHING: SessionPolicyGrants = {
  tools: [],
  grants: { commands: [], destinations: [], secrets: [] },
};

interface DeniedFixture {
  tool: string;
  harnessKey?: string;
  runs?: number;
  lastAt?: string;
  lastRunId?: string;
}

const denied = (fixture: DeniedFixture): DeniedToolFact => ({
  tool: fixture.tool,
  harnessKey: fixture.harnessKey ?? 'claude',
  runs: fixture.runs ?? 1,
  lastAt: fixture.lastAt ?? '2026-11-19T10:00:00.000Z',
  lastRunId: fixture.lastRunId ?? 'run-1',
});

const refused = (host: string, port: number): RefusedHostFact => ({
  host,
  port,
  runs: 2,
  lastAt: '2026-11-19T10:00:00.000Z',
  lastRunId: 'run-2',
});

// What each tool denied became: its connector's key and the tool, in the order given.
const matchedOf = (
  tools: readonly DeniedToolFact[],
  policy: SessionPolicyGrants = NOTHING,
): string[] =>
  refusals
    .toolsOf({ denied: tools, connectors: CONNECTORS, policy })
    .map(({ connector, tool }) => `${connector.key}/${tool}`);

describe("PolicyRefusalsUtils.toolsOf: a denied tool, on a connector of the member's (D155)", () => {
  test('Given a tool of a server stored with a credential and one of a claude.ai connector, when they are matched, then each is read back on its connector, by its key and by the name Claude Code knows it by', () => {
    expect(
      matchedOf([
        denied({ tool: 'mcp__atlassian__createJiraIssue' }),
        denied({ tool: 'mcp__claude_ai_Datadog__search_datadog_logs' }),
      ]),
    ).toEqual(['atlassian/createJiraIssue', 'datadog-ai/search_datadog_logs']);
  });

  test.each([
    ['a command of the shell', 'Bash'],
    ['a tool of the workflow server', 'mcp__workflow__report_created_ticket'],
    ['a whole server', 'mcp__atlassian'],
    ["a server of no connector of the member's", 'mcp__claude_ai_Gmail__send'],
    ['a name no tool has', 'mcp__atlassian__a tool!'],
  ])('Given %s (%s), when it is matched, then it is dropped', (_case, tool) => {
    expect(matchedOf([denied({ tool })])).toEqual([]);
  });

  test('Given a harness this service does not know, when its denial is matched, then it is dropped: its names are not read', () => {
    expect(
      matchedOf([denied({ tool: 'mcp__atlassian__createJiraIssue', harnessKey: 'codex' })]),
    ).toEqual([]);
  });

  test("Given a tool whose name begins with two servers' names, when it is matched, then the longest server wins", () => {
    expect(matchedOf([denied({ tool: 'mcp__acme__docs__search' })])).toEqual(['acme-docs/search']);
    expect(matchedOf([denied({ tool: 'mcp__acme__search' })])).toEqual(['acme/search']);
  });

  test("Given a tool the member's Policy gives by its name, or every tool of its server, when it is matched, then it is dropped; another server's rule does not", () => {
    const tools = [
      denied({ tool: 'mcp__atlassian__createJiraIssue' }),
      denied({ tool: 'mcp__acme__search' }),
    ];

    expect(
      matchedOf(tools, {
        tools: [{ server: 'atlassian', tools: ['createJiraIssue'] }],
        grants: NOTHING.grants,
      }),
    ).toEqual(['acme/search']);
    expect(
      matchedOf(tools, { tools: [{ server: 'acme', tools: null }], grants: NOTHING.grants }),
    ).toEqual(['atlassian/createJiraIssue']);
    expect(
      matchedOf(tools, {
        tools: [{ server: 'acme-docs', tools: null }],
        grants: NOTHING.grants,
      }),
    ).toEqual(['atlassian/createJiraIssue', 'acme/search']);
  });

  test('Given one tool denied under two harnesses, when it is matched on its connector, then it is one refusal: the sessions added, the newest time and session', () => {
    const descriptors = new HarnessDescriptors([
      new ClaudeHarnessDescriptor(new ClaudeServerNameUtils()),
      new SlashHarnessDescriptor(),
    ]);
    const twoHarnesses = new PolicyRefusalsUtils(
      new ConnectorNamesUtils(descriptors),
      new OptionalUtils(),
    );

    expect(
      twoHarnesses.toolsOf({
        denied: [
          denied({
            tool: 'mcp__acme__search',
            runs: 2,
            lastAt: '2026-11-18T10:00:00.000Z',
            lastRunId: 'run-old',
          }),
          denied({
            tool: 'acme/search',
            harnessKey: 'slash',
            runs: 3,
            lastAt: '2026-11-19T10:00:00.000Z',
            lastRunId: 'run-new',
          }),
        ],
        connectors: CONNECTORS,
        policy: NOTHING,
      }),
    ).toStrictEqual([
      {
        connector: ACME,
        tool: 'search',
        runs: 5,
        lastAt: '2026-11-19T10:00:00.000Z',
        lastRunId: 'run-new',
      },
    ]);
  });
});

describe('PolicyRefusalsUtils.hostsOf: a refused host a destination can name (D155)', () => {
  test("Given hosts on the loopback, an IPv6 address and a name no rule takes, when they are kept, then only those a destination's rule can name are", () => {
    expect(
      refusals
        .hostsOf({
          refused: [
            refused('localhost', 5432),
            refused('::1', 5432),
            refused('127.0.0.1', 6379),
            refused('bad_host!', 80),
          ],
          policy: NOTHING,
        })
        .map(({ host, port }) => `${host}:${port}`),
    ).toEqual(['localhost:5432', '127.0.0.1:6379']);
  });

  test("Given a host and a port the member's Policy lets through, when they are kept, then it is dropped; the same host on another port is not", () => {
    expect(
      refusals
        .hostsOf({
          refused: [refused('localhost', 5432), refused('localhost', 6379)],
          policy: {
            tools: [],
            grants: {
              commands: [],
              destinations: [{ host: 'localhost', port: 5432 }],
              secrets: [],
            },
          },
        })
        .map(({ host, port }) => `${host}:${port}`),
    ).toEqual(['localhost:6379']);
  });

  test('Given now, when the window is asked, then it begins fourteen days before', () => {
    expect(refusals.sinceOf(new Date('2026-11-20T12:00:00.000Z')).toISOString()).toBe(
      '2026-11-06T12:00:00.000Z',
    );
  });
});

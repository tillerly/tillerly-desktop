import { describe, expect, test } from 'vitest';
import { ACTOR_PROFILES } from '../../src/actors/actor-definitions.constants';
import type { HarnessGuarantees } from '@tillerly/runner/protocol/harnesses/harnesses.interface';
import { SessionPolicyUtils } from '../../src/runs/planning/utils/session-policy.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';

// `SessionPolicyUtils`: a session's policy grants each MCP server once, by the name its harness
// knows it by, two grants of some tools of one server giving the tools of both, each once, never
// the server whole, and whole when the member's rule names every tool of a custom server; a harness
// that guarantees everything refuses nothing, and one with no sandbox and no guard of the push is
// refused naming both, as the member reads them.

const policies = new SessionPolicyUtils(new OptionalUtils());
const EVERYTHING: HarnessGuarantees = {
  files: ['read', 'edit_worktrees'],
  shell: ['none', 'confined'],
  git: ['none', 'history', 'own_branches'],
};

describe('SessionPolicyUtils.of: the policy of a session', () => {
  test("Given its actor's policy and its grants, when the policy is built, then each server it reaches is granted once, by the name its harness knows it by, and a server it does not reach grants nothing", () => {
    expect(
      policies.of({
        actor: ACTOR_PROFILES.triage.policy,
        grants: [
          { server: 'workflow', tools: ['report_created_ticket'] },
          { server: 'atlassian', tools: ['createJiraIssue'] },
          { server: 'atlassian', tools: ['createJiraIssue', 'getJiraIssue'] },
          { server: 'datadog', tools: ['search_datadog_logs'] },
          { server: 'sentry', tools: ['list_issues'] },
        ],
        harnessNames: { workflow: null, atlassian: 'Atlassian', datadog: null },
      }),
    ).toStrictEqual({
      ...ACTOR_PROFILES.triage.policy,
      mcp: [
        { server: 'workflow', harnessName: null, tools: ['report_created_ticket'] },
        {
          server: 'atlassian',
          harnessName: 'Atlassian',
          tools: ['createJiraIssue', 'getJiraIssue'],
        },
        { server: 'datadog', harnessName: null, tools: ['search_datadog_logs'] },
      ],
    });
  });

  test('Given two grants of some tools of one server, when the policy is built, then the server is granted the tools of both, each once, and never whole', () => {
    expect(
      policies.of({
        actor: ACTOR_PROFILES.resolver.policy,
        grants: [
          { server: 'buildkite-mcp', tools: ['list_builds', 'read_logs'] },
          { server: 'buildkite-mcp', tools: ['read_logs', 'tail_logs'] },
        ],
        harnessNames: { 'buildkite-mcp': null },
      }).mcp,
    ).toStrictEqual([
      {
        server: 'buildkite-mcp',
        harnessName: null,
        tools: ['list_builds', 'read_logs', 'tail_logs'],
      },
    ]);
  });

  test("Given a grant of some tools of a custom server and its member's rule for every tool of it, when the policy is built, then the server is granted whole: every tool wins the union (D153)", () => {
    expect(
      policies.of({
        actor: ACTOR_PROFILES.resolver.policy,
        grants: [
          { server: 'acme-tools', tools: ['search'] },
          { server: 'acme-tools', tools: null },
        ],
        harnessNames: { 'acme-tools': null },
      }).mcp,
    ).toStrictEqual([{ server: 'acme-tools', harnessName: null, tools: null }]);
  });
});

describe('SessionPolicyUtils.refusalOf: a policy its harness cannot guarantee', () => {
  const resolver = { ...ACTOR_PROFILES.resolver.policy, mcp: [] };

  test('Given a harness that guarantees everything, when a resolver policy is checked, then nothing is refused', () => {
    expect(
      policies.refusalOf({
        policy: resolver,
        guarantees: EVERYTHING,
        harnessKey: 'claude',
        actorName: 'Resolver',
      }),
    ).toBeNull();
  });

  test('Given a harness with no sandbox and no guard of the push, when a resolver policy is checked, then the refusal names both, as the human reads them', () => {
    expect(
      policies.refusalOf({
        policy: resolver,
        guarantees: { ...EVERYTHING, shell: ['none'], git: ['none', 'history'] },
        harnessKey: 'other',
        actorName: 'Resolver',
      }),
    ).toBe(
      "The harness other cannot guarantee that the Resolver runs its commands in a sandbox, pushes only its tickets' branches: choose another harness on Settings › Harness",
    );
  });
});

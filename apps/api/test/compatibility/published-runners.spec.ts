import { describe, expect, test } from 'vitest';
import { ACTOR_ORDER, ACTOR_PROFILES } from '../../src/actors/actor-definitions.constants';
import type { ActorType } from '../../src/actors/actors.types';
import { OLDEST_RUNNER_PROTOCOL } from '../../src/runners/runners.constants';
import type { CheckoutRequest } from '@tillerly/runner/protocol/projects/projects.types';
import type { RunJob } from '@tillerly/runner/protocol/runs/runs.interface';
import { WORKTREE_ID_LENGTH } from '@tillerly/runner/protocol/worktrees/worktrees.constants';
import { acceptedPublishedRunners, validatorsOf } from './published-runners';

// That every Runner published by a tag the API still accepts (D137) reads what the API writes
// today: a job of every actor on every working area, and every event of its stream, each read whole
// by that Runner's own validators; a published Runner whose wire the API no longer accepts is left
// out.

// The projects a job names: one with a base branch, and one before it was read.
const PROJECT = {
  id: 'project-1',
  name: 'checkout',
  remoteUrl: 'git@bitbucket.org:acme/checkout.git',
  cloneUrl: 'git@bitbucket.org:acme/checkout.git',
  baseBranch: 'main',
  sshKeyPath: null,
};

// Every working area a job carries, as the API's planning writes it.
const WORKSPACES: readonly CheckoutRequest[] = [
  { kind: 'repository', source: 'folder', project: PROJECT },
  {
    kind: 'worktrees',
    source: 'code_host',
    project: PROJECT,
    slot: 2,
    tickets: [
      { key: 'ACME-142', branch: 'feat/ACME-142' },
      { key: 'ACME-150', branch: 'an-existing-branch' },
    ],
  },
  { kind: 'plan', source: 'folder', planId: 'plan-1', repositories: [PROJECT] },
];

// A job of an actor on a working area: its policy the actor's, granted a workflow tool and a server
// the harness knows by a name of its own.
const jobOf = (actor: ActorType, workspace: CheckoutRequest): RunJob => ({
  runId: `run-${actor}-${workspace.kind}`,
  harnessKey: 'claude',
  model: 'sonnet',
  timeoutMs: 1_800_000,
  prompt: 'The prompt',
  policy: {
    files: ACTOR_PROFILES[actor].policy.files,
    shell: ACTOR_PROFILES[actor].policy.shell,
    git: ACTOR_PROFILES[actor].policy.git,
    mcp: [
      { server: 'workflow', harnessName: null, tools: ['get_plan'] },
      { server: 'atlassian', harnessName: 'Atlassian', tools: null },
    ],
  },
  resumeSessionId: 'session-1',
  workspace,
  unreachableHosts: ['bitbucket.org', '*.bitbucket.org', 'tillerly.example'],
  memberPolicy: { commands: [], destinations: [], secrets: [] },
  tenant: { id: 'tenant-acme', name: 'Acme' },
  secrets: {
    harnessApiKey: null,
    mcpServers: {
      workflow: { type: 'http', url: 'http://127.0.0.1:4100/mcp', headers: {} },
    },
    runToken: 'k3Jq7xY2pLm9Qa1Zt8Vb4Nc6Wd0Ef5Gh2Ij7Kl3Mn9O',
  },
  logSeq: 1,
});

const JOBS: readonly RunJob[] = ACTOR_ORDER.flatMap((actor) =>
  WORKSPACES.map((workspace) => jobOf(actor, workspace)),
);

const PUBLISHED = acceptedPublishedRunners();

// The wire changes by addition only (D137): what the API writes today is read by every Runner
// published that it still accepts — the protocol of each tag `desktop-v*`, taken out of git.
describe('The published Runners the API accepts read what it writes today (D137)', () => {
  test('Every published Runner whose channel the API no longer accepts is left out', () => {
    expect(
      PUBLISHED.every(({ protocolVersion }) => protocolVersion >= OLDEST_RUNNER_PROTOCOL),
    ).toBe(true);
  });

  PUBLISHED.forEach((runner) => {
    test(`Given ${runner.tag} (version ${runner.protocolVersion}), when it reads a job of every actor on every working area and every event, then each is read whole`, async () => {
      const published = await validatorsOf(runner);

      JOBS.forEach((job) => expect(published.runJobSchema.parse(job)).toBeTruthy());
      expect(published.runnerCancelEventSchema.parse({ runId: 'run-1' })).toBeTruthy();
      expect(
        published.runnerAskEventSchema.parse({ askedAt: '2026-11-12T10:00:00.000Z' }),
      ).toBeTruthy();
      expect(
        published.runnerRemoveWorktreeEventSchema.parse({
          askedAt: '2026-11-12T10:00:00.000Z',
          worktree: 'a'.repeat(WORKTREE_ID_LENGTH),
        }),
      ).toBeTruthy();
    });
  });
});

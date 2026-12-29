import { describe, expect, test } from 'vitest';
import { JobReadingUtils } from '../../src/connection/utils/job-reading.utils';
import { RUNNER_UPDATE } from '../../src/protocol/runners/runners.constants';
import type { RunJob } from '../../src/protocol/runs/runs.interface';

// JobReadingUtils (D137, D176): a job read whole; one written for a later Runner refused by its
// run, naming the paths it cannot read and the update command and none of its values, its secrets
// included; a plan whose id climbs out of its folder refused as naming a folder by no id; a job
// whose run cannot be read, or whose run is a path, throws.

const reading = new JobReadingUtils();

// A planner's job, as an API of this Runner's version writes it: its secrets are what a refusal must
// never repeat.
const JOB: RunJob = {
  runId: 'run-7',
  harnessKey: 'claude',
  model: 'sonnet',
  timeoutMs: 60_000,
  prompt: 'Grill the plan',
  policy: {
    files: 'read',
    shell: 'none',
    git: { access: 'history', commands: ['log', 'show'] },
    mcp: [],
  },
  resumeSessionId: null,
  workspace: {
    kind: 'repository',
    source: 'folder',
    project: {
      id: 'p1',
      name: 'checkout',
      remoteUrl: null,
      cloneUrl: null,
      baseBranch: null,
      sshKeyPath: null,
    },
  },
  unreachableHosts: [],
  memberPolicy: { commands: [], destinations: [], secrets: [] },
  secrets: { harnessApiKey: 'sk-secret-key', mcpServers: {}, runToken: 'run-token-secret' },
  logSeq: 1,
  tenant: { id: 'tenant-acme', name: 'Acme' },
};

// The job as a later API might write it: a kind of git access this Runner does not know, and a field
// it requires gone.
const fromALaterApi = (): object => ({
  runId: JOB.runId,
  harnessKey: JOB.harnessKey,
  model: JOB.model,
  timeoutMs: JOB.timeoutMs,
  prompt: JOB.prompt,
  policy: { files: 'read', shell: 'none', git: { access: 'stacked_branches' }, mcp: [] },
  resumeSessionId: null,
  workspace: JOB.workspace,
  secrets: JOB.secrets,
  logSeq: JOB.logSeq,
  tenant: JOB.tenant,
});

describe('JobReadingUtils: a job, as this Runner reads it (D137)', () => {
  test('Given a job it reads whole, then it is the job', () => {
    expect(reading.of(JSON.stringify(JOB))).toEqual({ outcome: 'read', job: JOB });
  });

  test('Given a job written for a later Runner, then its run is refused, naming the paths it cannot read and how to update, and none of its values', () => {
    const read = reading.of(JSON.stringify(fromALaterApi()));

    expect(read).toEqual({
      outcome: 'unread',
      runId: 'run-7',
      reason: `This machine cannot read policy.git.access, unreachableHosts of this job: ${RUNNER_UPDATE}`,
    });
    expect(JSON.stringify(read)).not.toContain('stacked_branches');
    expect(JSON.stringify(read)).not.toContain('secret');
  });

  test('Given a job whose run cannot be read either, then it is not refused: reading it throws', () => {
    expect(() => reading.of(JSON.stringify({ prompt: 'no run' }))).toThrow();
  });

  test('Given a plan whose id climbs out of its folder, then its run is refused as a job naming a folder by no id, never as one to update for (D176)', () => {
    const job: RunJob = {
      runId: JOB.runId,
      harnessKey: JOB.harnessKey,
      model: JOB.model,
      timeoutMs: JOB.timeoutMs,
      prompt: JOB.prompt,
      policy: JOB.policy,
      resumeSessionId: null,
      workspace: { kind: 'plan', source: 'folder', planId: '../..', repositories: [] },
      unreachableHosts: [],
      memberPolicy: JOB.memberPolicy,
      secrets: JOB.secrets,
      logSeq: JOB.logSeq,
      tenant: JOB.tenant,
    };

    expect(reading.of(JSON.stringify(job))).toEqual({
      outcome: 'unread',
      runId: 'run-7',
      reason:
        'This job names a folder of this machine by workspace.planId, which is not an id: refused',
    });
  });

  test('Given a job whose run is a path, then it is not refused by that run: reading it throws (D176)', () => {
    expect(() => reading.of(JSON.stringify({ runId: '../../..' }))).toThrow();
  });
});

import type { z } from 'zod';
import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type { RunDetailView } from '@tillerly/contracts/runs/views/views.types';
import type { runJobSchema } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.validators';
import { WORKFLOW_SERVER } from '@tillerly/runner/protocol/runs/runs.constants';
import type { WorkTenant } from '@tillerly/runner/protocol/tenants/tenants.types';
import { EXAMPLE_PROJECTS } from '../plans/plans.constants';
import { EXAMPLE_HARNESS, EXAMPLE_TIMEOUT_MS } from '../runs/runs.constants';
import type { FakeRun } from '../runs/runs.interface';
import { REMOTE_URL_OF } from './sessions.constants';
import type { CheckoutRequest } from './sessions.types';

// The job of a run, as the Runner reads it from its stream (runJobSchema, its tenant named):
// the example's harness and model, a Policy that reads its files and calls the workflow server, its
// workspace by its actor — a project's repository for the triage and a resolver, the plan's folder for
// the planner and the publisher —, no secret but the run's token.
export class JobsBuilders {
  private readonly workspaces: Record<ActorType, (run: RunDetailView) => CheckoutRequest> = {
    triage: (run) => this.repositoryOf(run),
    resolver: (run) => this.repositoryOf(run),
    planner: (run) => this.planOf(run),
    publisher: (run) => this.planOf(run),
  };

  jobOf(run: FakeRun, tenant: WorkTenant, runToken: string): z.input<typeof runJobSchema> {
    return {
      runId: run.detail.id,
      harnessKey: run.detail.harnessKey ?? EXAMPLE_HARNESS.key,
      model: EXAMPLE_HARNESS.model,
      timeoutMs: EXAMPLE_TIMEOUT_MS,
      prompt: run.prompt,
      policy: {
        files: 'read',
        shell: 'none',
        git: { access: 'none' },
        mcp: [{ server: WORKFLOW_SERVER, harnessName: null, tools: null }],
      },
      resumeSessionId: null,
      workspace: this.workspaces[run.detail.actorType](run.detail),
      unreachableHosts: [],
      memberPolicy: { commands: [], destinations: [], secrets: [] },
      secrets: { harnessApiKey: null, mcpServers: {}, runToken },
      logSeq: run.logs.length,
      tenant,
    };
  }

  private repositoryOf(run: RunDetailView): CheckoutRequest {
    const projectId = run.projectId ?? '';
    const name = EXAMPLE_PROJECTS.get(projectId)?.name ?? projectId;
    return {
      kind: 'repository',
      source: 'folder',
      project: {
        id: projectId,
        name,
        remoteUrl: REMOTE_URL_OF(EXAMPLE_PROJECTS.get(projectId)?.codeHostRepo ?? name),
        cloneUrl: null,
        baseBranch: null,
      },
    };
  }

  private planOf(run: RunDetailView): CheckoutRequest {
    return { kind: 'plan', source: 'folder', planId: run.planId ?? run.id, repositories: [] };
  }
}

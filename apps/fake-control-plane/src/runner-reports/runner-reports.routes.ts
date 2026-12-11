import { harnessAuthModeSchema } from '@tillerly/runner/protocol/harnesses/harnesses.validators';
import {
  runnerConfigurationSchema,
  runnerHarnessesBodySchema,
  runnerScanBodySchema,
  runnerUsageBodySchema,
} from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.validators';
import { RUNNER_ROUTES } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import { runnerWorktreesBodySchema } from '@tillerly/runner/protocol/worktrees/worktrees.validators';
import type { RunnerConfiguration } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.types';
import type { HarnessesBuilders } from '../harnesses/harnesses.builders';
import type { HarnessesState } from '../harnesses/harnesses.interface';
import type { FakeCall, FakeRoute } from '../http/http.interface';
import type { RouteGroup } from '../http/http-routes.interface';
import type { RouteDefinitionsUtils } from '../http/utils/route-definitions.utils';
import { RUNNER_BASE } from '../runner/runner.constants';
import type { WorkspaceState } from '../workspace/workspace.interface';
import type { WorktreesBuilders } from '../worktrees/worktrees.builders';
import type { WorktreesState } from '../worktrees/worktrees.interface';
import type { AcmeWorld } from '../world/acme-world';
import type { TenantStore } from '../world/tenant.store';
import type { ScanReportsService } from './scan-reports.service';
import type { RunnerReportStores } from './runner-reports.interface';

// The Runner's side of the pages of its person's machine, with its token: the
// settings it reads, and what it reports — the listing of the folder, the harnesses it found, the plan
// usage it read, its worktrees. What is the machine's — the harnesses it found, its worktrees — is
// recorded where the person's machine facts are kept (AcmeWorld.machineTenantOf, D179); a scan in the
// tenant whose page asked it, the person's default tenant for a Runner of an earlier version.
export class RunnerReportsRoutes implements RouteGroup {
  constructor(
    private readonly define: RouteDefinitionsUtils,
    private readonly world: AcmeWorld,
    private readonly stores: RunnerReportStores,
    private readonly scans: ScanReportsService,
    private readonly harnesses: HarnessesBuilders,
    private readonly worktrees: WorktreesBuilders,
  ) {}

  routes(): readonly FakeRoute[] {
    return [
      this.define.json(
        `GET ${RUNNER_BASE}/${RUNNER_ROUTES.configuration}`,
        runnerConfigurationSchema,
        { caller: 'runner' },
        (call) => this.configurationOf(call),
      ),
      this.define.empty(
        `POST ${RUNNER_BASE}/${RUNNER_ROUTES.scan}`,
        { caller: 'runner', body: runnerScanBodySchema },
        (call) => {
          const userId = call.runner().userId;
          const tenantId = call.body.tenantId ?? this.world.machineTenantOf(userId);
          // A tenant the person is no member of refused TENANT_NOT_FOUND, as the API refuses it.
          this.world.memberIn(userId, tenantId);
          const state = this.stores.projects.of(tenantId);
          state.scan = this.scans.reported(state, call.body.scan);
        },
      ),
      this.define.empty(
        `POST ${RUNNER_BASE}/${RUNNER_ROUTES.harnesses}`,
        { caller: 'runner', body: runnerHarnessesBodySchema },
        (call) => {
          const state = this.of(this.stores.harnesses, call);
          const machine = call.runner().name;
          state.harnesses = state.harnesses.map((harness) => {
            const report = call.body.harnesses.find((candidate) => candidate.key === harness.key);
            const parts = this.harnesses.partsOf(harness);
            parts.configuration =
              report === undefined
                ? harness.configuration
                : this.harnesses.reported(harness.configuration, report, machine);
            return this.harnesses.rebuilt(harness, parts);
          });
        },
      ),
      this.define.empty(
        `POST ${RUNNER_BASE}/${RUNNER_ROUTES.usage}`,
        { caller: 'runner', body: runnerUsageBodySchema },
        (call) => {
          const state = this.of(this.stores.harnesses, call);
          const harness = state.harnesses.find((candidate) => candidate.key === call.body.key);
          const usage = harness === undefined ? undefined : state.usages.get(harness.id);
          if (usage !== undefined) {
            state.usages.set(usage.harnessId, this.harnesses.usageRead(usage, call.body));
          }
        },
      ),
      this.define.empty(
        `POST ${RUNNER_BASE}/${RUNNER_ROUTES.worktrees}`,
        { caller: 'runner', body: runnerWorktreesBodySchema },
        (call) => {
          const state: WorktreesState = this.of(this.stores.worktrees, call);
          state.view = this.worktrees.reported(
            state.view,
            call.body,
            this.of(this.stores.projects, call).projects,
          );
        },
      ),
    ];
  }

  // GET /api/runner/configuration (D179): the person's repositories folder, the projects' clones
  // of every tenant of theirs, and their harnesses' CLI — the login `account` when a tenant of theirs
  // uses it.
  private configurationOf(call: FakeCall<object, object>): RunnerConfiguration {
    const userId = call.runner().userId;
    const workspace: WorkspaceState = this.of(this.stores.workspaces, call);
    const harnesses: HarnessesState = this.of(this.stores.harnesses, call);
    const tenants = this.world.tenantsOf(userId).map((tenant) => tenant.id);
    const tenantHarnesses = tenants.flatMap((id) => this.stores.harnesses.of(id).harnesses);
    return {
      repositoriesFolder: workspace.settings.reposRoot,
      projectPaths: tenants
        .flatMap((id) => this.stores.projects.of(id).projects)
        .flatMap((project) => (project.path === null ? [] : [project.path])),
      harnesses: harnesses.harnesses.map((harness) => ({
        key: harness.key,
        binaryPath: harness.configuration.binaryPath,
        authMode: tenantHarnesses.some(
          (used) =>
            used.key === harness.key &&
            used.configuration.authMode === harnessAuthModeSchema.enum.account,
        )
          ? harnessAuthModeSchema.enum.account
          : harness.configuration.authMode,
      })),
    };
  }

  // A domain's state where the Runner's person's machine facts are kept.
  private of<State extends object>(
    store: TenantStore<State>,
    call: FakeCall<object, object>,
  ): State {
    return store.of(this.world.machineTenantOf(call.runner().userId));
  }
}

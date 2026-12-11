import type { ImportResult, ProjectView } from '@tillerly/contracts/projects/projects.types';
import {
  branchesQuerySchema,
  importBodySchema,
  importableQuerySchema,
  projectsSourceBodySchema,
  updateProjectBodySchema,
} from '@tillerly/contracts/projects/projects.validators';
import { RUNNER_EVENTS } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.constants';
import type { RowsUtils } from '../common/utils/rows.utils';
import { CONNECTOR_NOT_FOUND } from '../connectors/connectors.constants';
import type { ConnectorsState } from '../connectors/connectors.interface';
import { STATUS } from '../http/http.constants';
import type { FakeCall, FakeRoute } from '../http/http.interface';
import type { RouteGroup } from '../http/http-routes.interface';
import type { RouteDefinitionsUtils } from '../http/utils/route-definitions.utils';
import type { RunnerAsksUtils } from '../runner-reports/utils/runner-asks.utils';
import type { SessionStarter } from '../sessions/session-starter.port';
import type { WorkspaceBuilders } from '../workspace/workspace.builders';
import type { WorkspaceState } from '../workspace/workspace.interface';
import type { AcmeWorld } from '../world/acme-world';
import type { TenantStore } from '../world/tenant.store';
import type { ProjectChangesBuilders } from './project-changes.builders';
import type { ProjectsBuilders } from './projects.builders';
import { MAIN_BRANCH, PROJECT_NOT_FOUND, TRIAGE_BY_HAND_PROMPT } from './projects.constants';
import type { ProjectsState } from './projects.interface';

// Settings › Projects (D45, D120): the tenant's projects, the listing of the folder asked of
// the Runner, the code host's repositories imported, the base branch chosen, a project changed, and
// Run triage — a session queued, its job sent to the Runner when one is connected (D172).
export class ProjectsRoutes implements RouteGroup {
  constructor(
    private readonly define: RouteDefinitionsUtils,
    private readonly world: AcmeWorld,
    private readonly store: TenantStore<ProjectsState>,
    private readonly connectors: TenantStore<ConnectorsState>,
    private readonly workspaces: TenantStore<WorkspaceState>,
    private readonly builders: ProjectsBuilders,
    private readonly changes: ProjectChangesBuilders,
    private readonly workspace: WorkspaceBuilders,
    private readonly rows: RowsUtils,
    private readonly sessions: SessionStarter,
    private readonly asks: RunnerAsksUtils,
  ) {}

  routes(): readonly FakeRoute[] {
    return [
      this.define.answered(
        'GET /api/tenants/:tenantId/projects',
        { caller: 'person' },
        (call) => this.stateOf(call).projects,
      ),
      this.define.answered(
        'GET /api/tenants/:tenantId/projects/scan',
        { caller: 'person' },
        (call) => this.stateOf(call).scan,
      ),
      this.define.empty(
        'POST /api/tenants/:tenantId/projects/scan',
        { caller: 'person', status: STATUS.accepted },
        (call) => this.askScan(call),
      ),
      this.define.answered(
        'GET /api/tenants/:tenantId/projects/import',
        { caller: 'person', query: importableQuerySchema },
        (call) => this.builders.importable(this.stateOf(call).projects, call.query.query),
      ),
      this.define.answered(
        'POST /api/tenants/:tenantId/projects/import',
        { caller: 'person', body: importBodySchema },
        (call) => this.imported(call.body.repositories, this.stateOf(call)),
      ),
      this.define.answered(
        'PUT /api/tenants/:tenantId/projects/source',
        { caller: 'person', body: projectsSourceBodySchema },
        (call) => {
          const state = this.workspaces.of(call.person().tenant.id);
          state.settings = this.workspace.withSource(state.settings, call.body.source);
          return this.workspace.ofPerson(
            this.workspaces.of(this.world.machineTenantOf(call.person().user.id)).settings,
            state.settings,
          );
        },
      ),
      this.define.answered(
        'GET /api/tenants/:tenantId/projects/:id/branches',
        { caller: 'person', query: branchesQuerySchema },
        (call) => {
          this.projectOf(call);
          return this.builders.branches(call.query.query);
        },
      ),
      this.define.answered(
        'PATCH /api/tenants/:tenantId/projects/:id',
        { caller: 'person', body: updateProjectBodySchema },
        (call) => {
          const connectors = this.connectors.of(call.person().tenant.id).connectors;
          return this.save(
            call,
            this.changes.patched(this.projectOf(call), call.body, (id) =>
              this.rows.found(connectors, id, CONNECTOR_NOT_FOUND),
            ),
          );
        },
      ),
      this.define.answered(
        'POST /api/tenants/:tenantId/projects/:id/triage',
        { caller: 'person' },
        (call) => {
          const project = this.projectOf(call);
          const run = this.sessions.start({
            asker: call.person(),
            actorType: 'triage',
            projectId: project.id,
            planId: null,
            ticketKey: null,
            prompt: TRIAGE_BY_HAND_PROMPT,
          });
          this.save(
            call,
            this.changes.withActiveTriage(project, {
              runId: run.id,
              trigger: run.trigger,
              status: 'queued',
              since: run.queuedAt,
            }),
          );
          return run;
        },
      ),
    ];
  }

  // The Runner asked to list the folder: the page reads the listing again until it is answered.
  private askScan(call: FakeCall<object, object>): void {
    this.asks.ask(call.person(), RUNNER_EVENTS.scan);
    const state = this.stateOf(call);
    state.scan = this.builders.scanAnswering(state.scan, 'waiting');
  }

  // The repositories read from the code host, those that were no project yet added.
  private imported(slugs: readonly string[], state: ProjectsState): ImportResult {
    const added = slugs
      .filter((slug) => !state.projects.some((project) => project.codeHostRepo === slug))
      .map((slug) =>
        this.builders.added({
          id: this.world.nextId('project'),
          name: this.builders.nameOf(slug),
          repository: slug,
          path: null,
          remoteUrl: null,
          baseBranch: MAIN_BRANCH,
        }),
      );
    state.projects = state.projects.concat(added);
    return { imported: slugs.length, added: added.length };
  }

  private stateOf(call: FakeCall<object, object>): ProjectsState {
    return this.store.of(call.person().tenant.id);
  }

  private projectOf(call: FakeCall<object, object>): ProjectView {
    return this.rows.found(this.stateOf(call).projects, call.param('id'), PROJECT_NOT_FOUND);
  }

  private save(call: FakeCall<object, object>, project: ProjectView): ProjectView {
    const state = this.stateOf(call);
    state.projects = this.rows.replaced(state.projects, project);
    return project;
  }
}

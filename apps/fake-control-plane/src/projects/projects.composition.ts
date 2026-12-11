import { ParamsUtils } from '../common/utils/params.utils';
import { CasesUtils } from '../common/utils/cases.utils';
import { RowsUtils } from '../common/utils/rows.utils';
import { ConnectorsBuilders } from '../connectors/connectors.builders';
import { ConnectorsRoutes } from '../connectors/connectors.routes';
import { CredentialsBuilders } from '../credentials/credentials.builders';
import type { FakeDependencies } from '../fake-control-plane.interface';
import { HarnessesBuilders } from '../harnesses/harnesses.builders';
import { HarnessesRoutes } from '../harnesses/harnesses.routes';
import type { RouteGroup } from '../http/http-routes.interface';
import { PoliciesBuilders } from '../policies/policies.builders';
import { PoliciesRoutes } from '../policies/policies.routes';
import { PromptBlocksRoutes } from '../prompts/prompt-blocks.routes';
import { PromptsBuilders } from '../prompts/prompts.builders';
import { PromptsRoutes } from '../prompts/prompts.routes';
import { RunnerReportsRoutes } from '../runner-reports/runner-reports.routes';
import { ScanReportsService } from '../runner-reports/scan-reports.service';
import { RunnerAsksUtils } from '../runner-reports/utils/runner-asks.utils';
import { WorkspaceBuilders } from '../workspace/workspace.builders';
import { WorkspaceRoutes } from '../workspace/workspace.routes';
import { WorktreesBuilders } from '../worktrees/worktrees.builders';
import { WorktreesRoutes } from '../worktrees/worktrees.routes';
import { ProjectChangesBuilders } from './project-changes.builders';
import { ProjectsBuilders } from './projects.builders';
import { ProjectsRoutes } from './projects.routes';

// The composition of the pages of a person's projects and machine (D172): Settings › Projects and
// its workspace, Connectors, the Harness page, Policies, the Prompt Studio and its blocks, the
// worktrees of Settings › Runner, and the Runner's reports and configuration behind them. Each domain's
// state a store of the world, rebuilt at a reset.
export const projectsRouteGroups = (deps: FakeDependencies): RouteGroup[] => {
  const define = deps.define;
  const world = deps.world;
  const rows = new RowsUtils();
  const cases = new CasesUtils();
  const params = new ParamsUtils();
  const asks = new RunnerAsksUtils(world, deps.runnerEvents);
  const credentials = new CredentialsBuilders(world, rows);
  const projects = new ProjectsBuilders(world);
  const connectors = new ConnectorsBuilders(credentials, rows);
  const workspace = new WorkspaceBuilders(rows);
  const harnesses = new HarnessesBuilders(world, rows, cases);
  const policies = new PoliciesBuilders(world, cases);
  const prompts = new PromptsBuilders(world, rows);
  const worktrees = new WorktreesBuilders(world);
  const stores = {
    projects: world.storeOf((seed) => projects.stateOf(seed)),
    connectors: world.storeOf((seed) => connectors.stateOf(seed)),
    workspaces: world.storeOf((seed) => workspace.stateOf(seed)),
    harnesses: world.storeOf(() => harnesses.stateOf()),
    policies: world.storeOf((seed) => policies.stateOf(seed)),
    prompts: world.storeOf((seed) => prompts.stateOf(seed)),
    worktrees: world.storeOf((seed) => worktrees.stateOf(seed)),
  };
  return [
    new WorkspaceRoutes(define, world, stores.workspaces, workspace),
    new ProjectsRoutes(
      define,
      world,
      stores.projects,
      stores.connectors,
      stores.workspaces,
      projects,
      new ProjectChangesBuilders(projects, rows),
      workspace,
      rows,
      deps.sessions,
      asks,
    ),
    new ConnectorsRoutes(define, world, stores.connectors, connectors, credentials, rows),
    new HarnessesRoutes(define, world, stores.harnesses, harnesses, credentials, rows, asks),
    new PoliciesRoutes(define, world, stores.policies, stores.connectors, policies, rows),
    new PromptsRoutes(define, world, stores.prompts, prompts, rows, params, cases),
    new PromptBlocksRoutes(define, world, stores.prompts, prompts, rows, params),
    new WorktreesRoutes(define, world, stores.worktrees, worktrees, rows, params, asks),
    new RunnerReportsRoutes(
      define,
      world,
      {
        projects: stores.projects,
        harnesses: stores.harnesses,
        worktrees: stores.worktrees,
        workspaces: stores.workspaces,
      },
      new ScanReportsService(world, projects, cases),
      harnesses,
      worktrees,
    ),
  ];
};

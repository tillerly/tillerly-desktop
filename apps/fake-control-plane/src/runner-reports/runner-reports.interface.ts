import type { HarnessesState } from '../harnesses/harnesses.interface';
import type { ProjectsState } from '../projects/projects.interface';
import type { WorkspaceState } from '../workspace/workspace.interface';
import type { WorktreesState } from '../worktrees/worktrees.interface';
import type { TenantStore } from '../world/tenant.store';

// The states the Runner's reports change and its configuration reads.
export interface RunnerReportStores {
  projects: TenantStore<ProjectsState>;
  harnesses: TenantStore<HarnessesState>;
  worktrees: TenantStore<WorktreesState>;
  workspaces: TenantStore<WorkspaceState>;
}

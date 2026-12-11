import type { RowsUtils } from '../common/utils/rows.utils';
import type {
  UpdateWorkspaceBody,
  WorkspaceSettings,
} from '@tillerly/contracts/settings/settings.types';
import type { ProjectsSource } from '@tillerly/runner/protocol/settings/settings.types';
import type { TenantKind } from '@tillerly/contracts/tenants/tenants.types';
import { EXAMPLE_REPOS_ROOT } from '../projects/projects.constants';
import type { TenantSeed } from '../world/world.interface';
import type { WorkspaceState } from './workspace.interface';

// The workspace settings, every field written: the example's — Acme's projects in the example
// person's folder; their own tenant's folder not set yet —, and one changed.
export class WorkspaceBuilders {
  private readonly examples: Record<TenantKind, () => WorkspaceSettings> = {
    organization: () => ({ reposRoot: EXAMPLE_REPOS_ROOT, projectsSource: 'folder' }),
    personal: () => ({ reposRoot: null, projectsSource: 'folder' }),
  };

  constructor(private readonly rows: RowsUtils) {}

  stateOf(seed: TenantSeed): WorkspaceState {
    return { settings: this.examples[seed.tenant.kind]() };
  }

  // PATCH /api/tenants/:tenantId/workspace: the folder given replaces it (null clears it), left out
  // it is kept.
  updated(settings: WorkspaceSettings, body: UpdateWorkspaceBody): WorkspaceSettings {
    return {
      reposRoot: this.rows.patched(body.reposRoot, settings.reposRoot),
      projectsSource: settings.projectsSource,
    };
  }

  // A tenant's settings as a person reads them (D179): the folder theirs, the source the tenant's.
  ofPerson(machine: WorkspaceSettings, tenant: WorkspaceSettings): WorkspaceSettings {
    return { reposRoot: machine.reposRoot, projectsSource: tenant.projectsSource };
  }

  // PUT /api/tenants/:tenantId/projects/source.
  withSource(settings: WorkspaceSettings, source: ProjectsSource): WorkspaceSettings {
    return { reposRoot: settings.reposRoot, projectsSource: source };
  }
}

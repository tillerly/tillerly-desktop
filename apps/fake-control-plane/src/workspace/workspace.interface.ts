import type { WorkspaceSettings } from '@tillerly/contracts/settings/settings.types';

// The workspace of a tenant in the fake's memory (D45): the repositories folder and where its
// projects come from. One per tenant: the fake keeps no member's apart from another's; the folder is
// read from the tenant that keeps the person's machine facts (AcmeWorld.machineTenantOf, D179).
export interface WorkspaceState {
  settings: WorkspaceSettings;
}

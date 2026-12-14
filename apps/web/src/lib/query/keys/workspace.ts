import { inTenant } from '@/lib/query/tenant-key';

// The keys of the workspace's reads, in the tenant shown: the settings, the projects and the
// folder's listing under one prefix; the code host's repositories and branches outside it.
export const workspaceKeys = {
  get all() {
    return inTenant(['workspace']);
  },
  get settings() {
    return inTenant(['workspace', 'settings']);
  },
  get projects() {
    return inTenant(['workspace', 'projects']);
  },
  // The last listing of the folder by the member's Runner.
  get scan() {
    return inTenant(['workspace', 'scan']);
  },
  // The repositories of the code host a search finds, page by page, on the code host chosen ('' for
  // the one the API reads when none is): outside the 'workspace' prefix, so that a write of the
  // page does not read again the pages of a dialog that is closing.
  importable: (codeHost: string, query: string) =>
    inTenant(['code-host-repositories', codeHost, query]),
  // The branches of a project a search finds (D120), outside 'workspace' too: saving the project's
  // form does not ask the code host again for its branches.
  branches: (projectId: string, query: string) =>
    inTenant(['code-host-branches', projectId, query]),
};

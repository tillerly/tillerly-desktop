// The barrel of the workspace feature: what the other features and app/ may import, leaf modules
// first (keys, the path and the labels before the hooks and the page, which import other barrels).
// delivery, plans and triage read useTicketUrlOf (where a ticket of a project is on its tracker); plans,
// triage and the settings' first start read useSettings and useProjects; builder reads BranchPicker, Start's
// branch chosen as a project's base branch is (D136).
export { workspaceKeys } from './keys';
export { PROJECTS_PATH } from './paths';
export { useProjects, useSettings, useUpdateProject, useUpdateSettings } from './queries';
export { useTicketUrlOf } from './use-ticket-url';
export { BranchPicker } from './components/BranchPicker';
export type { ProjectTicketRef } from './ticket-links';
// The descriptors of the feature's pages, which app/pages.ts lists for the router, the sidebar and
// Settings.
export { PROJECT_PAGE, PROJECTS_PAGE } from './pages';

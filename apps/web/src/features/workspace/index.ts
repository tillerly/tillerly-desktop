// The barrel of the workspace feature: what the other features and app/ may import.
// delivery, plans and triage read useTicketUrlOf (where a ticket of a project is on its tracker); plans,
// triage and the settings' first start read useSettings and useProjects; builder reads BranchPicker, Start's
// branch chosen as a project's base branch is (D136).
export { useProjects, useSettings, useUpdateProject } from './queries';
export { useTicketUrlOf } from './use-ticket-url';
export { BranchPicker } from './components/BranchPicker';
export type { ProjectTicketRef } from './ticket-links';
// The descriptors of the feature's pages, which app/pages.ts lists for the router, the sidebar and
// Settings.
export { PROJECT_PAGE, PROJECTS_PAGE } from './pages';

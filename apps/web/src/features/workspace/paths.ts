import { ALERT_LINKS } from '@tillerly/contracts/overview/overview.constants';

// The path of the Projects page, the one page of this feature and a section of Settings. The router
// (app/) declares the same pattern; the API's alerts and the other features link to it.
export const PROJECTS_PATH = ALERT_LINKS.projects;

// A project chosen on Projects, configured in the detail pane.
export const PROJECT_ROUTE = `${PROJECTS_PATH}/:id`;

export const projectPath = (id: string): string => `${PROJECTS_PATH}/${id}`;

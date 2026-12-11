// The panel's root, under its base (/admin, vite.config.ts): the organizations, its home (D116).
export const ROOT_PATH = '/';

// Where the panel is served, at the dashboard's origin (D178): the router's basename.
export const PANEL_BASENAME = '/admin';

// The dashboard's root, at the same origin, outside the panel's router: where a person who is no super
// admin is sent, by a navigation of the whole page (the dashboard is another application).
export const DASHBOARD_ROOT = '/';

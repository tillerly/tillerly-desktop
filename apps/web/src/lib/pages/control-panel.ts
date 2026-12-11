// Where the control panel is, at the dashboard's origin (D178): another application, which the
// dashboard's Vite forwards there and the dashboard reaches by a navigation of the whole page, never
// by its router. Written once, read by vite.config.ts too: this module imports nothing.
export const CONTROL_PANEL_ROOT = '/admin';

export const CONTROL_PANEL_PATH = `${CONTROL_PANEL_ROOT}/`;

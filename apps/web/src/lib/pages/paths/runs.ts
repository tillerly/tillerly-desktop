// The page of a session: its route for the router (app/), and its path, built once here for every
// link to it. The sidebar has no entry for it: it lights the one its work belongs to (D218).

const SESSIONS_PATH = '/runs';

// The router's pattern of a session's page, read by the runs feature (`pages.tsx`, `RunList`) and by
// the sidebar, which lights the entry a session belongs to (`lit-place.ts`, `list-menus.ts`);
// `runPath`, below, is what every link to a session reads.
export const RUN_ROUTE = `${SESSIONS_PATH}/:id`;

export const runPath = (id: string): string => `${SESSIONS_PATH}/${id}`;

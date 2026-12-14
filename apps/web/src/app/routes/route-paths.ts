import { ROOT_PATH } from '@/lib/pages/paths/frame';

// A page's path below the route it is mounted under: a feature writes its paths from the root
// (/runs/:id, /settings/runner), and the router mounts them under the tenant's route, or Settings'.
// A child route's path is relative to its parent's.
export const pathUnder = (parent: string, path: string): string =>
  parent === ROOT_PATH ? path.slice(ROOT_PATH.length) : path.slice(parent.length + 1);

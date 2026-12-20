import { matchPath } from 'react-router';
import { useRunSection } from '@/features/runs';
import { RUN_ROUTE } from '@/lib/pages/paths/runs';

// Where the sidebar is: the page open, read without its tenant, and the path its entries light by.
export interface SidebarPlace {
  pathname: string;
  lit: string;
}

// The page open lights its own entry; a session's page lights the page its work belongs to — its
// plan's Plans, its Builder ticket's Builder, its project's triage's Triage, else Work (runSectionOf, D218) —,
// open or collapsed, once the session is read: the page's own read, nothing more is asked.
export const useSidebarPlace = (pathname: string): SidebarPlace => {
  const id = matchPath(RUN_ROUTE, pathname)?.params.id ?? null;
  const section = useRunSection(id);
  return { pathname, lit: section?.to ?? pathname };
};

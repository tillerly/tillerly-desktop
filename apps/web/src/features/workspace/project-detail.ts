import { listedOf } from '@/lib/pages/selection';
import type { ProjectView } from '@tillerly/contracts/projects/projects.types';

// The project of the detail pane of Settings › Projects: the one shown, and where it is — a clone
// of the member's folder, one that left it, or a repository of their code host (D83).
//
// The project configured in the detail pane: the one the URL names, else the first in the
// API's order (enabled first, then by name), else none while there is no project. A URL naming one
// that is not listed goes back to Projects (isUnlisted of lib/pages) before this is read.
export const selectedProjectOf = (
  id: string | null,
  projects: readonly ProjectView[] = [],
): ProjectView | null => listedOf(id, projects) ?? projects[0] ?? null;

// Where the project is, under its state in the detail pane: a clone of the member's folder, one that
// left it (kept, and it cannot be enabled), or a repository of their code host, with no folder (D83).
export type ProjectPlace = 'folder' | 'notInFolder' | 'codeHost';

export const projectPlaceOf = ({ path, present }: ProjectView): ProjectPlace => {
  if (!present) {
    return 'notInFolder';
  }
  return path === null ? 'codeHost' : 'folder';
};

import type { ProjectsSourceBody } from '@tillerly/contracts/projects/projects.types';
import { projectsSourceBodySchema } from '@tillerly/contracts/projects/projects.validators';
import type { WorkspaceSettings } from '@tillerly/contracts/settings/settings.types';

// Where the member's projects come from, as the page writes it: the body of a choice of the toggle,
// and whether the folder is listed at once after it.
//
// After the member chooses their folder, their projects are not present until the folder is listed:
// the page asks their Runner to list it at once when a folder is set and the Runner can be
// asked, as Save and list repositories does.
export const listsFolderAfter = (
  { projectsSource, reposRoot }: WorkspaceSettings,
  canAsk: boolean,
): boolean => projectsSource === 'folder' && reposRoot !== null && canAsk;

// The body of a choice of the toggle: null when it was unchosen (a toggle group answers '' then).
export const sourceBodyOf = (value: string): ProjectsSourceBody | null => {
  const parsed = projectsSourceBodySchema.safeParse({ source: value });
  return parsed.success ? parsed.data : null;
};

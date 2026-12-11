import type { ProjectView, ScanView } from '@tillerly/contracts/projects/projects.types';

// The projects of a tenant in the fake's memory, and the last listing of the folder.
export interface ProjectsState {
  projects: ProjectView[];
  scan: ScanView;
}

// A project of the example, the facts its view is built from.
export interface ExampleProject {
  id: string;
  name: string;
  repository: string;
  enabled: boolean;
  triageEveryHours: number | null;
  openTickets: number;
  openHumanActions: number;
  lastTriageHoursAgo: number | null;
}

// A repository of the code host the import lists: its slug, and how long ago it changed.
export interface ExampleRepository {
  slug: string;
  daysAgo: number;
}

// A branch of an example repository.
export interface ExampleBranch {
  name: string;
  hoursAgo: number;
  pullRequestId: number | null;
}

// A tracker's site a project's tickets are read on, and where on it.
export interface TicketsSite {
  id: string;
  key: string;
  name: string;
  tracker: string | null;
  siteUrl: string | null;
  projectKey: string | null;
  label: string | null;
}

// What a project is built from when an import or a scan adds it: its id, its name, its repository on
// the code host (none for a folder's clone on no code host), its clone's folder, its base branch.
export interface AddedProject {
  id: string;
  name: string;
  repository: string | null;
  path: string | null;
  remoteUrl: string | null;
  baseBranch: string | null;
}

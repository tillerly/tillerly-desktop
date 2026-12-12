import type {
  BranchesQuery,
  ImportableQuery,
  ImportBody,
  ProjectsSourceBody,
  UpdateProjectBody,
  BranchesView,
  ImportablePage,
  ImportResult,
  ProjectView,
  ScanView,
} from '@tillerly/contracts/projects/projects.types';
import type {
  UpdateWorkspaceBody,
  WorkspaceSettings,
} from '@tillerly/contracts/settings/settings.types';
import { http, searchParams } from '@/lib/http/client';

// One function per endpoint of the Projects page, typed by the API's contract: the member's
// workspace settings, their projects, the listing of their folder by their Runner, the import from
// a code host, where their projects come from, a project's branches on its code host and its
// change.
export const getSettings = () => http.get<WorkspaceSettings>('/workspace');

export const updateSettings = (body: UpdateWorkspaceBody) =>
  http.patch<WorkspaceSettings>('/workspace', body);

export const listProjects = () => http.get<ProjectView[]>('/projects');

// The member's Runner is asked to list their folder: it answers on its own.
export const scanProjects = () => http.post<void>('/projects/scan');

// The last listing of the folder: whether the Runner's answer is awaited, and what it came to.
export const getScan = () => http.get<ScanView>('/projects/scan');

// A page of the repositories of the member's code host, each with their project of it if any.
export const listImportable = (query: ImportableQuery) =>
  http.get<ImportablePage>(`/projects/import${searchParams({ ...query })}`);

export const importProjects = (body: ImportBody) =>
  http.post<ImportResult>('/projects/import', body);

// Where all of the member's projects come from; their projects move with it.
export const setProjectsSource = (body: ProjectsSourceBody) =>
  http.put<WorkspaceSettings>('/projects/source', body);

// The branches of a project's repository on its code host, by name: what its base branch is chosen
// from (D120).
export const listBranches = (id: string, query: BranchesQuery) =>
  http.get<BranchesView>(`/projects/${id}/branches${searchParams({ ...query })}`);

export const updateProject = ({ id, body }: { id: string; body: UpdateProjectBody }) =>
  http.patch<ProjectView>(`/projects/${id}`, body);

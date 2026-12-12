import {
  infiniteQueryOptions,
  keepPreviousData,
  type InfiniteData,
  type QueryKey,
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { actorKeys } from '@/features/actors';
import { overviewKeys } from '@/features/overview';
import { builderKeys } from '@/features/builder';
import { REMOTE_MS, SLOW_MS } from '@/lib/query/cadences';
import { useWrite } from '@/lib/query/use-write';
import { connectorKeys } from '@/features/connectors';
import { answerOf, isAwaiting, pollingOf, useRunnerAsk } from '@/features/runner';
import {
  getScan,
  getSettings,
  importProjects,
  listBranches,
  listImportable,
  listProjects,
  scanProjects,
  setProjectsSource,
  updateProject,
  updateSettings,
} from './api';
import { workspaceKeys } from './keys';
import { listingLanded, scanNoteOf, shownFindingOf } from './scan-summary';
import { DEFAULT_CODE_HOST, importChoicesOf } from './import-selection';
import type { ImportablePage } from '@tillerly/contracts/projects/projects.types';

// The reads and writes of Settings › Projects: the settings and the projects, the listing of the
// folder by the member's Runner, the import from the code host and its branches, the source of the
// projects and a project's change.
//
// Edited by the member: read on mount and after a write, never polled, so a form is never
// overwritten under the cursor.
export const useSettings = () =>
  useQuery({ queryKey: workspaceKeys.settings, queryFn: getSettings });

// The repositories carry the next and last run of their triage: read every 15 s.
export const useProjects = () =>
  useQuery({ queryKey: workspaceKeys.projects, queryFn: listProjects, refetchInterval: SLOW_MS });

// The settings hold the repositories folder only: the page and the alerts read it. Listing the
// folder again is its own write (useScanProjects).
export const useUpdateSettings = () =>
  useWrite(updateSettings, [workspaceKeys.all, overviewKeys.all]);

// What a listing of the folder saved changes, and an import or a change of source as much: the
// projects — a repository added or gone, present or not —, the Builder's list of the projects'
// tickets and what the agents may work on. Read at each write, in the tenant shown.
const listingChanges = (): readonly QueryKey[] => [
  workspaceKeys.all,
  builderKeys.projectTicketViews,
  actorKeys.all,
  overviewKeys.all,
];

// Scan asks the member's Runner to list their folder: its answer arrives on its own, and
// the listing is read again until the API says it is not awaited. The ask changes nothing else.
export const useScanProjects = () => useWrite(scanProjects, [workspaceKeys.scan]);

// The last listing of the folder: read on mount, every FAST_MS while the Runner's answer is
// awaited and every SLOW_MS otherwise — an answer that comes after the page stopped waiting is read
// all the same. Once a listing lands, what it saved is read again.
export const useScan = () => {
  const client = useQueryClient();
  const query = useQuery({
    queryKey: workspaceKeys.scan,
    queryFn: getScan,
    refetchInterval: (read) => pollingOf(answerOf(read.state.data), SLOW_MS),
  });
  const answeredAt = query.data?.answeredAt;
  const seen = useRef(answeredAt);
  useEffect(() => {
    const landed = listingLanded(seen.current, answeredAt);
    seen.current = answeredAt;
    if (landed) {
      void Promise.all(listingChanges().map((queryKey) => client.invalidateQueries({ queryKey })));
    }
  }, [answeredAt, client]);
  return query;
};

// The listing of the folder as the card offers it: the ask, the last listing and what of it is said,
// whether the member's Runner is asked, what is said under the folder, and whether the button
// spins.
export const useFolderListing = () => {
  const ask = useScanProjects();
  const view = useScan();
  const answer = answerOf(view.data);
  const { canAsk, note } = useRunnerAsk(answer, scanNoteOf);
  return {
    ask,
    view,
    finding: shownFindingOf(view.data),
    canAsk,
    note,
    busy: isAwaiting(ask.isPending, answer),
  };
};

export type FolderListing = ReturnType<typeof useFolderListing>;

// The first page of a list of the code host's is asked with no cursor; each next one with the
// nextCursor the page before answered, opaque — the API's adapter writes and reads it. A
// nextCursor of null is no next page.
const FIRST_PAGE = null as string | null;
const cursorOf = (pageParam: string | null): string | undefined => pageParam ?? undefined;

// The pages of the repositories a search finds on a code host, DEFAULT_CODE_HOST for the one the API
// reads when none is chosen.
// The pages of the code host's repositories, each hook selecting what it reads of them.
const importableOptions = <T>(
  codeHost: string,
  query: string,
  select: (data: InfiniteData<ImportablePage, string | null>) => T,
) =>
  infiniteQueryOptions({
    queryKey: workspaceKeys.importable(codeHost, query),
    queryFn: ({ pageParam }) =>
      listImportable({ codeHost: codeHost || undefined, query, cursor: cursorOf(pageParam) }),
    initialPageParam: FIRST_PAGE,
    getNextPageParam: (last) => last.nextCursor,
    select,
  });

// The repositories of the code host a search finds, a page at a time, while the import dialog is
// open (its form exists only then): read at each search and each Load more, never polled. A new
// search shows the loading state, not the rows of the last one under the words of the next.
export const useImportable = (codeHost: string, query: string) =>
  useInfiniteQuery(
    importableOptions(codeHost, query, (data) => data.pages.flatMap((page) => page.repositories)),
  );

// The code hosts an import may read, and the one the API reads when none is chosen: what the
// first page with no choice and no search answered, the one the dialog opens on, kept while a search
// or another code host is read.
export const useImportChoices = () =>
  useInfiniteQuery(
    importableOptions(DEFAULT_CODE_HOST, '', (data) => importChoicesOf(data.pages[0])),
  );

// The branches of a project a search finds (D120), a page at a time, read while its list is open
// (the list exists only then), never polled: the code host is asked once per search and per Load
// more, and the last answer stays on screen while the next search's comes.
export const useBranches = (projectId: string, query: string) =>
  useInfiniteQuery({
    queryKey: workspaceKeys.branches(projectId, query),
    queryFn: ({ pageParam }) => listBranches(projectId, { query, cursor: cursorOf(pageParam) }),
    initialPageParam: FIRST_PAGE,
    getNextPageParam: (last) => last.nextCursor,
    select: (data) => data.pages.flatMap((page) => page.branches),
    staleTime: REMOTE_MS,
    placeholderData: keepPreviousData,
    retry: false,
  });

// An import adds projects, as a scan does. The dialog's list is not under workspaceKeys.all, so the
// dialog closing does not read its pages again.
export const useImportProjects = () => useWrite(importProjects, listingChanges());

// A change of source moves the projects: present or not, with a path or not.
export const useSetProjectsSource = () => useWrite(setProjectsSource, listingChanges());

// A project's connectors change what the Builder lists, which connectors are in use, and the
// alerts; its triage, what the agents do.
export const useUpdateProject = () =>
  useWrite(updateProject, listingChanges().concat([connectorKeys.all]));

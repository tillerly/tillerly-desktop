import { http, searchParams } from '@/lib/http/client';
import type { Page } from '@tillerly/contracts/common/common.types';
import type { QueuedRunView } from '@tillerly/contracts/runs/runs.types';
import type { TriageRunView } from '@tillerly/contracts/runs/views/views.types';

const TRIAGES_PATH = '/triages';

// The triages, through the API: listed by pages, one queued by hand on a project, one removed.
//
// The triages, newest first, one page before the cursor given (usePagedQuery reads them).
export const listTriages = (before: string | undefined) =>
  http.get<Page<TriageRunView>>(`${TRIAGES_PATH}${searchParams({ before })}`);

// New triage: one queued by hand on the project, one at a time per project.
export const runTriage = (projectId: string) =>
  http.post<QueuedRunView>(`/projects/${projectId}/triage`);

// Delete a triage that ended: its log goes, its cost stays.
export const removeTriage = (id: string) => http.delete<void>(`${TRIAGES_PATH}/${id}`);

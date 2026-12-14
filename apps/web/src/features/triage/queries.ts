import { usePagedQuery } from '@/lib/query/use-paged-query';
import { useWrite } from '@/lib/query/use-write';
import { listTriages, removeTriage, runTriage } from './api';
import { triageKeys } from '@/lib/query/keys/triage';

// The reads and writes of the Triage page: the triages by pages, New triage, and a triage deleted.
//
// The triages, newest first, by pages, read again while the page is open: one moves while it runs.
export const useTriages = () => usePagedQuery({ queryKey: triageKeys.list, readPage: listTriages });

// New triage queues a session: the list, the project's "Now", the sessions, the slots and the
// Overview change.
export const useRunTriage = () => useWrite(runTriage, ['triage', 'project', 'session']);

// Delete takes a triage out of the list and its log away; its session's page reads it again.
export const useRemoveTriage = () => useWrite(removeTriage, ['triage', 'session']);

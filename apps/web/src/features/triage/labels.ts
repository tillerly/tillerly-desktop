import type { RunTrigger } from '@tillerly/contracts/runs/runs.types';
import type { TriageNow } from './triage-projects';
import type { TriageRemoval } from './past-triages';
import type { GroupKey } from '@/lib/i18n/keys';

// The keys of the Triage page's words, by state: who started a triage, a project's triage now, and
// Delete or why it waits.
//
// Who started a triage, after when it started.
export const TRIGGER_LABEL: Record<RunTrigger, GroupKey<'triage', 'trigger'>> = {
  manual: 'trigger.manual',
  schedule: 'trigger.schedule',
};

// A project's triage now, in its Now cell.
export const NOW_LABEL: Record<TriageNow['kind'], GroupKey<'triage', 'projects.now'>> = {
  noLogs: 'projects.now.noLogs',
  idle: 'projects.now.idle',
  queued: 'projects.now.queued',
  running: 'projects.now.active',
};

// Delete, or why it waits: a triage queued or running is stopped first, on its session; a
// colleague's is not offered (null).
export const DELETE_ACTION: Record<
  TriageRemoval,
  { reason: GroupKey<'triage', 'detail'> | null } | null
> = {
  allowed: { reason: null },
  whileActive: { reason: 'detail.deleteWhileActive' },
  notYours: null,
};

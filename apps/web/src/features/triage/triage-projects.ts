import type { ActiveTriageStatus, ProjectView } from '@tillerly/contracts/projects/projects.types';
import type { GlyphState } from '@tillerly/ui/molecules/StatusGlyph';

// What the projects of the Triage page show of each: every enabled project, those a triage can
// read — with a Logs connector — and the others, whose schedule is disabled and which say why.

export const triageProjectsOf = (projects: readonly ProjectView[]): ProjectView[] =>
  projects.filter((project) => project.enabled);

// A triage reads a project's errors in its Logs connector: the API refuses one without.
export const readsLogs = (project: ProjectView): boolean => project.connectors.logs !== null;

// The projects New triage offers: those a triage can read.
export const readableProjectsOf = (projects: readonly ProjectView[]): ProjectView[] =>
  triageProjectsOf(projects).filter(readsLogs);

// The connector a project's errors are read in, by its name, under the project's.
export type LogsLine = { kind: 'logs'; name: string } | { kind: 'none' };

export const logsLineOf = ({ connectors }: ProjectView): LogsLine =>
  connectors.logs === null ? { kind: 'none' } : { kind: 'logs', name: connectors.logs.name };

// The triage of a project now: none without logs, the one queued — waiting for its Runner — or
// running (one at a time), or none.
export type TriageNow =
  | { kind: 'noLogs' }
  | { kind: 'idle' }
  | { kind: ActiveTriageStatus; runId: string; since: string };

export const triageNowOf = (project: ProjectView): TriageNow => {
  if (!readsLogs(project)) {
    return { kind: 'noLogs' };
  }
  const { active } = project.triage;
  return active
    ? { kind: active.status, runId: active.runId, since: active.since }
    : { kind: 'idle' };
};

// Each one's glyph, beside its words (D139): turning while a triage is at work, the hollow ring of
// one waiting for its Runner or of nothing running; none without logs, whose dash says it.
export const NOW_GLYPH: Record<TriageNow['kind'], GlyphState | null> = {
  noLogs: null,
  idle: 'waiting',
  queued: 'waiting',
  running: 'running',
};

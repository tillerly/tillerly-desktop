import type { OwnerRef } from '../tenancy/tenancy.interface';
import type { TriageBody, TriageWindowHours } from './triage-schedules.types';

// A member's automatic triage of a project (D39): on every intervalHours, or off keeping its interval.
export interface TriageScheduleRecord {
  id: string;
  enabled: boolean;
  intervalHours: number;
  maxWindowHours: TriageWindowHours;
  nextRunAt: Date | null;
}

export interface ScheduleChange {
  enabled: boolean;
  intervalHours: number;
  maxWindowHours: TriageWindowHours;
  nextRunAt: Date | null;
}

// What decides when a triage schedule runs next: the one it has, the one asked, and the project's last
// triage.
export interface ScheduleFacts {
  current: TriageScheduleRecord | null;
  lastRunAt: Date | null;
  next: { enabled: boolean; intervalHours: number };
  now: Date;
}

// A triage set to every N hours (null: off), from the schedule it has, and how far back it reads
// (left out: as it is).
export interface TriageChangeFacts {
  current: TriageScheduleRecord | null;
  lastRunAt: Date | null;
  everyHours: number | null;
  maxWindowHours?: TriageWindowHours;
  now: Date;
}

// A change of a project, as it asks for its triage.
export interface TriageAsk {
  current: TriageScheduleRecord | null;
  lastRunAt: Date | null;
  asked: TriageBody | undefined;
  now: Date;
}

// A member's triage schedule whose run is due.
export interface DueTriage {
  id: string;
  projectId: string;
  projectName: string;
  // The member whose schedule it is: the triage runs on their Runner (D39).
  owner: OwnerRef;
  intervalHours: number;
}

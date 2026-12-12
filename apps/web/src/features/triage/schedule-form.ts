import type { UpdateProjectBody, ProjectView } from '@tillerly/contracts/projects/projects.types';
import {
  DEFAULT_TRIAGE_INTERVAL_HOURS,
  TRIAGE_WINDOW_HOURS,
} from '@tillerly/contracts/triage-schedules/triage-schedules.constants';
import { updateProjectBodySchema } from '@tillerly/contracts/projects/projects.validators';
import type { GroupKey } from '@/lib/i18n/keys';
import { LAST_SEGMENT, parseWith, type FormResult } from '@tillerly/ui/lib/form/form';
import type { FieldIssues } from '@tillerly/ui/lib/form/field-issues';

// What a project's row sends of the member's schedule of it: off or every N hours, saved as it is
// chosen; and how far back its triage reads (D60), from its menu. Each sends the triage
// alone, with the other half as it is.
//
// The value of Off among the choices of the row.
export const SCHEDULE_OFF = 'off';

// The intervals the row offers: the API's for a new schedule, then twice and once a day.
const OFFERED_HOURS: readonly number[] = [DEFAULT_TRIAGE_INTERVAL_HOURS, 12, 24];

export interface ScheduleChoice {
  // The toggle's value: Off, or the hours.
  value: string;
  hours: number | null;
  label: GroupKey<'triage', 'schedule.choice'>;
}

const OFF_CHOICE: ScheduleChoice = {
  value: SCHEDULE_OFF,
  hours: null,
  label: 'schedule.choice.off',
};

const everyChoice = (hours: number): ScheduleChoice => ({
  value: String(hours),
  hours,
  label: 'schedule.choice.every',
});

const valueOfHours = (everyHours: number | null): string =>
  everyHours === null ? SCHEDULE_OFF : String(everyHours);

// The project's schedule, as the toggle holds it.
export const scheduleValueOf = ({ triage }: ProjectView): string => valueOfHours(triage.everyHours);

// What the toggle shows: the choice being saved, until the projects are read again with it; else the
// project's. A refused one goes back to the project's.
export const shownScheduleOf = (
  project: ProjectView,
  saving: UpdateProjectBody | undefined,
): string => {
  const everyHours = saving?.triage?.everyHours;
  return everyHours === undefined ? scheduleValueOf(project) : valueOfHours(everyHours);
};

// Off, then the intervals offered, shortest first; one set before that is not offered (every 6
// hours) among them, so that it stays shown, and chosen.
export const scheduleChoicesOf = ({ triage }: ProjectView): ScheduleChoice[] => {
  const hours = Array.from(new Set(OFFERED_HOURS.concat(triage.everyHours ?? []))).sort(
    (a, b) => a - b,
  );
  return [OFF_CHOICE].concat(hours.map(everyChoice));
};

// The choice a toggle's value names; none when it names none — the toggle answers '' when its
// chosen item is pressed again, which changes nothing.
export const chosenScheduleOf = (project: ProjectView, value: string): ScheduleChoice | null =>
  scheduleChoicesOf(project).find((choice) => choice.value === value) ?? null;

// The schedule chosen, the window kept.
export const scheduleBodyOf = (
  project: ProjectView,
  everyHours: number | null,
): UpdateProjectBody => ({
  triage: { everyHours, maxWindowHours: project.triage.maxWindowHours },
});

// How far back a triage may read: the API's closed list, offered as it is.
export const TRIAGE_WINDOWS: readonly number[] = TRIAGE_WINDOW_HOURS;

// The window chosen, the schedule kept, parsed by the contract's schema: no window the API does not
// offer is sent.
export const windowBodyOf = (
  project: ProjectView,
  maxWindowHours: string,
): FormResult<UpdateProjectBody> =>
  parseWith(
    updateProjectBodySchema,
    { triage: { everyHours: project.triage.everyHours, maxWindowHours: Number(maxWindowHours) } },
    LAST_SEGMENT,
  );

// What a refused window would need, beside it: none — the window is chosen in the API's own list, so
// the schema refuses nothing the dialog offers.
export const WINDOW_FIELD_ISSUES = {} satisfies FieldIssues;

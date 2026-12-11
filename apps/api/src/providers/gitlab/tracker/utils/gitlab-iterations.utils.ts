import { Injectable } from '@nestjs/common';
import type {
  TrackerSprintState,
  TrackerSprint,
} from '../../../../connectors/trackers/trackers.types';
import { GITLAB_DATE_LENGTH, GITLAB_ITERATION_STATES } from '../gitlab-issues.constants';
import type { GitLabIterationPayload } from '../gitlab-issues.types';

// An issue's iteration as its sprint: GitLab's own sprint, on Premium and Ultimate. Whether it
// is the current one is said by its dates — GitLab's REST API answers its state as a number its
// documentation does not name —: ended before today, it is closed; starting after today, future;
// else, today within it, active. A date is YYYY-MM-DD, compared as written.
@Injectable()
export class GitLabIterationsUtils {
  sprintOf(iteration: GitLabIterationPayload, today: string): TrackerSprint {
    return {
      id: iteration.id,
      name: iteration.title ?? `${iteration.start_date} – ${iteration.due_date}`,
      state: this.stateOf(iteration, today),
    };
  }

  // An issue's sprints: its iteration, the one it is in; none for an issue in no iteration.
  sprintsOf(iteration: GitLabIterationPayload | null, today: string): TrackerSprint[] {
    return iteration === null ? [] : [this.sprintOf(iteration, today)];
  }

  // Today's date, as an iteration's are written: the day in UTC, GitLab's own clock for its dates.
  today(now: Date): string {
    return now.toISOString().slice(0, GITLAB_DATE_LENGTH);
  }

  private stateOf(iteration: GitLabIterationPayload, today: string): TrackerSprintState {
    return GITLAB_ITERATION_STATES.find(({ holds }) => holds(iteration, today))?.state ?? 'active';
  }
}

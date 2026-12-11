import { Injectable } from '@nestjs/common';
import { GITHUB_SPRINT_STATES } from '../github-issues.constants';
import type { GitHubMilestonePayload, GitHubOpenMilestone } from '../github-issues.types';
import type { TrackerSprint } from '../../../../connectors/trackers/trackers.types';

// A repository's milestones as sprints.
@Injectable()
export class GitHubMilestonesUtils {
  // The active one: the open milestone due the soonest, past due included; null when no open one
  // has a due date.
  activeOf(milestones: readonly GitHubOpenMilestone[]): number | null {
    const due = milestones
      .filter((milestone) => milestone.dueOn)
      .sort((a, b) => String(a.dueOn).localeCompare(String(b.dueOn)));
    return due[0]?.number ?? null;
  }

  sprintOf(milestone: GitHubMilestonePayload, active: number | null): TrackerSprint {
    return {
      id: milestone.number,
      name: milestone.title,
      state:
        GITHUB_SPRINT_STATES[milestone.state][milestone.number === active ? 'active' : 'other'],
    };
  }
}

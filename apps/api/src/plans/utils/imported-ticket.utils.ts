import { Injectable } from '@nestjs/common';
import type { TrackerTicketDetail } from '../../connectors/trackers/trackers.interface';
import { DEFAULT_PRIORITY, PRIORITIES, STORY_POINTS } from '../plans.constants';
import type { ImportedTicketData } from '../plans.interface';
import type { PlanTicketType, Priority } from '../plans.types';

// The Jira issue types a ticket of a plan has; any other (a sub-task, a spike) is a task.
const TYPES_BY_ISSUE_TYPE: Readonly<Record<string, PlanTicketType>> = {
  bug: 'bug',
  story: 'story',
  task: 'task',
};

// How a Jira ticket becomes T1 of a plan, and the brief that starts its revision.
@Injectable()
export class ImportedTicketUtils {
  toTicket(
    detail: TrackerTicketDetail,
    impactedService: string,
    branch: string | null,
  ): ImportedTicketData {
    return {
      ticketKey: detail.ticket.key,
      branch,
      type: this.typeOf(detail.ticket.issueType),
      title: detail.ticket.summary,
      impactedService,
      storyPoints: this.storyPointsOf(detail.storyPoints),
      priority: this.priorityOf(detail.ticket.priority),
      description: detail.description,
    };
  }

  // The type a ticket of the tracker has in a plan, by its issue type: any other than a bug, a story
  // or a task is a task. Start names a new branch by it too (D136).
  typeOf(issueType: string): PlanTicketType {
    return TYPES_BY_ISSUE_TYPE[issueType.toLowerCase()] ?? 'task';
  }

  // The nearest Fibonacci value, the lower on a tie; none on Jira is the smallest.
  storyPointsOf(points: number | null): number {
    return STORY_POINTS.reduce(
      (nearest, candidate) =>
        Math.abs(candidate - (points ?? 0)) < Math.abs(nearest - (points ?? 0))
          ? candidate
          : nearest,
      STORY_POINTS[0],
    );
  }

  priorityOf(name: string | null): Priority {
    return PRIORITIES.find((priority) => priority === name) ?? DEFAULT_PRIORITY;
  }

  // The planner reads it as the human's first message.
  briefOf(key: string): string {
    return [
      `Review the ticket ${key}, imported as T1 of this plan: it is already on its tracker.`,
      'Read the code it touches, and grill me on what is unclear or missing, with your recommendations.',
      'Change T1 only where the revision improves it: its title, description, story points (re-estimate them) or priority. Every change is published to the tracker before it is implemented.',
      'Do not add tickets: this plan holds only T1. ADRs and domain terms are welcome.',
    ].join('\n\n');
  }
}

import type { PlanEventName, PlanStatus } from '../plans.types';

// What the end of publishing announces, by the status the plan ends in.
export const PUBLISHING_OUTCOME_EVENTS: Record<PlanStatus, readonly PlanEventName[]> = {
  draft: [],
  publishing: [],
  published: ['PlanPublished'],
  publish_failed: ['PlanPublishFailed'],
};

// The label of every ticket a plan publishes, beside the label of its project's Tickets filter.
export const PLANNED_LABEL = 'ai-planned';

// The outcome of a publisher session, told in the conversation of its plan.
export const PUBLISH_OUTCOME = {
  published:
    'Published: every draft is on the ticket tracker, and in the documentation when it has a page for it.',
  incomplete: 'Publishing did not complete: publish again to retry what is left.',
} as const;

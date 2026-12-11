import { listWords } from './plans/list';
import { planWords } from './plans/plan';
import { chatWords } from './plans/chat';
import { draftsWords } from './plans/drafts';
import { reassignWords } from './plans/reassign';
import { invalidWords } from './plans/invalid';

// The words of the plans feature, in the first language. They are the terms of CONTEXT.md
// (Planning): a plan, its brief, the planner and its turns, the drafts (ticket drafts with their
// T<N>, ADR drafts, domain terms), the epic, publish and published, changed, implement and the
// implementation state.
// The groups are files of their own (en/plans/), spread into this one namespace: the keys are the
// same as if they were written here.
export const plans = {
  ...listWords,
  ...planWords,
  ...chatWords,
  ...draftsWords,
  ...reassignWords,
  ...invalidWords,
} as const;

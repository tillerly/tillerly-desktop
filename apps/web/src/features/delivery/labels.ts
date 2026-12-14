import type { ParseKeys } from 'i18next';
import type { HumanActionAuthor } from './human-action-author';

// The labels of the delivery feature: who added a human action. A ticket's status is the tickets
// feature's (TICKET_STATUS).
// Who added a human action; a resolver's label names its slot.
export const HUMAN_ACTION_AUTHOR = {
  triage: 'author.triage',
  resolver: 'resolver',
  dashboard: 'author.dashboard',
} as const satisfies Record<HumanActionAuthor, ParseKeys<'delivery'>>;

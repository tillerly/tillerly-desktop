import type { TicketStatus } from '@tillerly/contracts/work/work.types';
import type { ParseKeys } from 'i18next';
import type { ToneLabel } from '@tillerly/ui/molecules/status-tones';
import type { HumanActionAuthor } from './human-action-author';

type DeliveryLabel = ToneLabel<'delivery'>;

// The labels of the delivery feature: the tone and the word of each ticket status, everywhere, and
// who added a human action.
//
// One tone per ticket status, everywhere (CONTEXT.md, Dashboard). The Plans build their own state
// table on top of this one; Work's row menu names the statuses with it.
export const TICKET_STATUS: Record<TicketStatus, DeliveryLabel> = {
  in_progress: { tone: 'accent', label: 'ticketStatus.in_progress' },
  pushed: { tone: 'waiting', label: 'ticketStatus.pushed' },
  pr_open: { tone: 'ok', label: 'ticketStatus.pr_open' },
  needs_human: { tone: 'needs-you', label: 'ticketStatus.needs_human' },
  merged: { tone: 'ok', label: 'ticketStatus.merged' },
  declined: { tone: 'neutral', label: 'ticketStatus.declined' },
  cancelled: { tone: 'neutral', label: 'ticketStatus.cancelled' },
};

// Who added a human action; a resolver's label names its slot.
export const HUMAN_ACTION_AUTHOR = {
  triage: 'author.triage',
  resolver: 'resolver',
  dashboard: 'author.dashboard',
} as const satisfies Record<HumanActionAuthor, ParseKeys<'delivery'>>;

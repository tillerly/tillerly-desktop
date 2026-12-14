import type { TicketStatus } from '@tillerly/contracts/work/work.types';
import type { ToneLabel } from '@tillerly/ui/molecules/status-tones';

// The tone and the word of each status of a ticket a resolver holds, one tone everywhere
// (CONTEXT.md, Dashboard): Work's row menu names the statuses with it, and the Plans build their
// implementation state on top of it.
export const TICKET_STATUS: Record<TicketStatus, ToneLabel<'tickets'>> = {
  in_progress: { tone: 'accent', label: 'status.in_progress' },
  pushed: { tone: 'waiting', label: 'status.pushed' },
  pr_open: { tone: 'ok', label: 'status.pr_open' },
  needs_human: { tone: 'needs-you', label: 'status.needs_human' },
  merged: { tone: 'ok', label: 'status.merged' },
  declined: { tone: 'neutral', label: 'status.declined' },
  cancelled: { tone: 'neutral', label: 'status.cancelled' },
};

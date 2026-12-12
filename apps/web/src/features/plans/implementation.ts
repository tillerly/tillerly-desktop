import type {
  ImplementationState,
  ImplementationSnapshot,
  PlanTicketView,
} from '@tillerly/contracts/plans/plans.types';
import { i18n } from '@/lib/i18n/i18n';
import { IMPLEMENTATION_STATE, type ImplementationLabel } from './labels';
import type { GroupKey } from '@/lib/i18n/keys';

// A planned ticket once published: the start it offers its plan's owner, whether a resolver started
// on it, and the badge of where its implementation is.
//
// What a planned ticket offers once published: Start now, whatever its blockers; Start again for
// one whose session ended without claiming it, or whose Builder ticket was cancelled (D80), which
// puts it back in the Builder. In a session, or claimed by a resolver, there is nothing to start.
export const START_ACTION: Record<ImplementationState, GroupKey<'plans', 'tickets.start'> | null> =
  {
    draft: null,
    not_requested: 'tickets.start.now',
    waiting: 'tickets.start.now',
    ready: 'tickets.start.now',
    failed: 'tickets.start.again',
    queued: null,
    running: null,
    in_progress: null,
    pushed: null,
    pr_open: null,
    needs_human: null,
    merged: null,
    declined: null,
    cancelled: 'tickets.start.again',
  };

export interface TicketStart {
  label: GroupKey<'plans', 'tickets.start'>;
  // The ticket's key, which the toast names.
  key: string;
}

// The start of a published ticket; nothing for a draft (the API refuses: TICKET_NOT_PUBLISHED).
// Started by the plan's owner only: nothing on a colleague's plan.
export const ticketStartOf = (
  { ticketKey, implementation }: Pick<PlanTicketView, 'ticketKey' | 'implementation'>,
  mine: boolean,
): TicketStart | null => {
  const label = START_ACTION[implementation.state];
  if (!mine || ticketKey === null || label === null) {
    return null;
  }
  return { label, key: ticketKey };
};

// A session took the ticket, or a resolver claimed it: the description it read is the one it
// started with.
export const RESOLVER_STARTED: Record<ImplementationState, boolean> = {
  draft: false,
  not_requested: false,
  waiting: false,
  ready: false,
  failed: false,
  queued: true,
  running: true,
  in_progress: true,
  pushed: true,
  pr_open: true,
  needs_human: true,
  merged: true,
  declined: true,
  // Its Builder ticket was cancelled (D80), maybe before any resolver started: Start again starts one
  // that reads the description as it is then.
  cancelled: false,
};

const LIVE_STATE: ImplementationState = 'running';

export interface ImplementationBadge extends ImplementationLabel {
  live: boolean;
  // What the sentence of waiting names: the blockers not merged yet.
  values: { keys: string };
}

// The badge of a planned ticket: its state, spinning while a resolver session runs on it.
export const implementationBadgeOf = ({
  state,
  waitingFor,
}: ImplementationSnapshot): ImplementationBadge => ({
  ...IMPLEMENTATION_STATE[state],
  live: state === LIVE_STATE,
  values: { keys: waitingFor.join(i18n.t('plans:listSeparator')) },
});

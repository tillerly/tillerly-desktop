import type {
  BuilderStepViewState,
  BuilderTicketStatus,
  BuilderStepView,
  BuilderTicketView,
} from '@tillerly/contracts/builder/builder.types';
import { i18n } from '@/lib/i18n/i18n';
import type { GlyphState } from '@tillerly/ui/molecules/StatusGlyph';
import {
  STEP_GLYPH,
  STEP_LABEL,
  STEP_STATE,
  TICKET_GROUP_LABEL,
  TICKET_STATUS,
  type BuilderKey,
} from './labels';

// The Builder tickets of the list, grouped by what they ask of the member: the active ones
// with a Step that waits for them or failed first, then those a session works on, then those that
// wait on a review, a build or another ticket. Within a group they keep the API's order, the newest
// first, so a poll moves a row only when its state moves it to another group.
export type TicketGroup = 'needsYou' | 'working' | 'waitingOnOthers' | 'all';

// The states of a Step that wait on the member: what needs them, and what failed. A Step queued waits
// for its session to start (D219): the ticket is Waiting on others.
const NEEDS_YOU_STATES: ReadonlySet<BuilderStepViewState> = new Set(['needs_you', 'failed']);

// What the groups read of a ticket.
type TicketState = Pick<BuilderTicketView, 'status' | 'steps' | 'currentStep'>;

export const currentStepOf = ({
  steps,
  currentStep,
}: Pick<BuilderTicketView, 'steps' | 'currentStep'>): BuilderStepView | null =>
  steps.find((view) => view.step === currentStep) ?? null;

// The Step that waits for the member: the first that needs them or failed, else the one the
// ticket is at; none once its flow ended. While its pull request is open the ticket stays at Pull
// request, and CI or QA may wait for them meanwhile.
export const actingStepOf = (
  ticket: Pick<BuilderTicketView, 'steps' | 'currentStep'>,
): BuilderStepView | null => {
  const current = currentStepOf(ticket);
  return current && (ticket.steps.find((view) => NEEDS_YOU_STATES.has(view.state)) ?? current);
};

export const needsYou = (ticket: TicketState): boolean => {
  const acting = actingStepOf(ticket);
  return ticket.status === 'active' && acting !== null && NEEDS_YOU_STATES.has(acting.state);
};

// Working (CONTEXT.md, Builder): not Needs you, and a session works on one of its Steps.
const isWorking = (ticket: TicketState): boolean =>
  !needsYou(ticket) && ticket.steps.some((view) => view.state === 'running');

// Waiting on others (CONTEXT.md, Builder): the rest — a review, a build, another ticket, or a session
// waiting to start (D219).
const isWaitingOnOthers = (ticket: TicketState): boolean => !needsYou(ticket) && !isWorking(ticket);

export interface TicketGroupView {
  group: TicketGroup;
  tickets: BuilderTicketView[];
}

// The active tickets in three groups, each shown only when it holds one; the done and the declined
// ones, which ask nothing, in one.
const GROUPING: Record<BuilderTicketStatus, (list: BuilderTicketView[]) => TicketGroupView[]> = {
  active: (list) =>
    [
      { group: 'needsYou' as const, tickets: list.filter(needsYou) },
      { group: 'working' as const, tickets: list.filter(isWorking) },
      { group: 'waitingOnOthers' as const, tickets: list.filter(isWaitingOnOthers) },
    ].filter((group) => group.tickets.length > 0),
  done: (list) => [{ group: 'all', tickets: list }],
  declined: (list) => [{ group: 'all', tickets: list }],
};

export const ticketGroupsOf = (
  status: BuilderTicketStatus,
  list: BuilderTicketView[],
): TicketGroupView[] => GROUPING[status](list);

// A group's heading: its own, or — the done and the declined ones being one group — their status.
export const groupHeadingOf = (group: TicketGroup, status: BuilderTicketStatus): BuilderKey =>
  TICKET_GROUP_LABEL[group] ?? TICKET_STATUS[status].label;

// The ticket /builder opens on: the first that needs the member, else the first of the list in
// the order of its groups; none when the Builder holds no active ticket.
export const firstTicketOf = (list: BuilderTicketView[]): BuilderTicketView | null =>
  ticketGroupsOf('active', list).at(0)?.tickets.at(0) ?? null;

// The glyph of a ticket's row (D139), by its group: what needs the member says whether it waits
// for them or failed; the rest says who has the ticket.
const GROUP_GLYPH: Record<TicketGroup, (ticket: BuilderTicketView) => GlyphState> = {
  needsYou: (ticket) => STEP_GLYPH[actingStepOf(ticket)?.state ?? 'needs_you'],
  working: () => 'running',
  waitingOnOthers: () => 'waiting',
  all: (ticket) => TICKET_GLYPH[ticket.status],
};

const TICKET_GLYPH: Record<BuilderTicketStatus, GlyphState> = {
  active: 'waiting',
  done: 'done',
  declined: 'unset',
};

export const ticketGlyphOf = (group: TicketGroup, ticket: BuilderTicketView): GlyphState =>
  GROUP_GLYPH[group](ticket);

// The active tickets in the order of the list's groups — Needs you, Working, Waiting on others —: the
// member's own on Work (D70).
export const inGroupOrder = (list: BuilderTicketView[]): BuilderTicketView[] =>
  ticketGroupsOf('active', list).flatMap((view) => view.tickets);

// Where a ticket is, in a few words: the Step that waits for the member, else the one it is at,
// in its state ("Pull request · Needs you"); how its flow ended once it did.
export const progressOf = (ticket: TicketState): string => {
  const acting = actingStepOf(ticket);
  if (acting === null) {
    return i18n.t(`builder:${TICKET_STATUS[ticket.status].label}` as const);
  }
  return i18n.t('builder:rail.progress', {
    step: i18n.t(`builder:${STEP_LABEL[acting.step]}` as const),
    state: i18n.t(`builder:${STEP_STATE[acting.state].label}` as const),
  });
};

// What a row says under the ticket's summary, after its key: the Step that waits for the member,
// else the one it is at; how its flow ended once it did.
export const rowStepOf = (ticket: TicketState): BuilderKey => {
  const acting = actingStepOf(ticket);
  return acting === null ? TICKET_STATUS[ticket.status].label : STEP_LABEL[acting.step];
};

// A group shows its first rows, and how many more it holds until it is opened; the ticket shown on
// the page stays in sight, after them, even when the group is closed.
export const VISIBLE_ROWS = 3;

export interface VisibleRows {
  rows: BuilderTicketView[];
  // How many rows "N more" opens.
  more: number;
}

export const visibleRowsOf = ({
  tickets,
  open,
  selectedId,
}: {
  tickets: BuilderTicketView[];
  open: boolean;
  selectedId: string | null;
}): VisibleRows => {
  if (open || tickets.length <= VISIBLE_ROWS) {
    return { rows: tickets, more: 0 };
  }
  const rows = tickets.filter((ticket, index) => index < VISIBLE_ROWS || ticket.id === selectedId);
  return { rows, more: tickets.length - rows.length };
};

// The ids of the tickets that need the member, as one value a render can compare with the
// previous one.
export const needingIdsOf = (list: readonly BuilderTicketView[]): string =>
  list
    .filter(needsYou)
    .map((ticket) => ticket.id)
    .join(' ');

// What a screen reader hears when tickets came to need the member since the list was last seen:
// the ticket and its Step when it is one, how many when several; nothing when none is new (one left
// the group, or none moved).
export const needsYouSentenceOf = ({
  seenIds,
  list,
}: {
  seenIds: string;
  list: readonly BuilderTicketView[];
}): string => {
  const seen = new Set(seenIds.split(' '));
  const arrived = list.filter((ticket) => needsYou(ticket) && !seen.has(ticket.id));
  const first = arrived.at(0);
  if (first === undefined) {
    return '';
  }
  if (arrived.length > 1) {
    return i18n.t('builder:list.announce.many', { count: arrived.length });
  }
  const step = actingStepOf(first)?.step ?? 'plan';
  return i18n.t('builder:list.announce.one', {
    key: first.key,
    step: i18n.t(`builder:${STEP_LABEL[step]}` as const),
  });
};

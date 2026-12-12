import type {
  PlanMessageRole,
  PlanTicketType,
  Priority,
  ImplementationState,
} from '@tillerly/contracts/plans/plans.types';
import type { TicketStatus } from '@tillerly/contracts/work/work.types';
import type { ParseKeys } from 'i18next';
import { TICKET_STATUS } from '@/features/delivery';
import type { Tone, ToneLabel } from '@tillerly/ui/molecules/status-tones';
import type { EpicMode } from './form/epic';
import type { GroupKey } from '@/lib/i18n/keys';

// The labels of Plans: the keys of its words and the badges' tones — implementation states,
// speakers, ticket types, priorities, the draft badges and the epic's hints and fixed choices.
//
// The badges are typed `ToneLabel<'plans'>` (`ui/molecules/status-tones.ts`): a ticket waiting for
// its blockers and a changed draft are `needs-you`, a ticket ready or queued `waiting`.
export type PlansKey = ParseKeys<'plans'>;

// The words of an implementation state: the plan's, or Delivery's ticket statuses after a resolver
// claimed the ticket. Rendered with useTranslation(['plans', 'delivery']).
export type ImplementationKey =
  | `plans:${GroupKey<'plans', 'implementation'>}`
  | `delivery:${Extract<ParseKeys<'delivery'>, `ticketStatus.${string}`>}`;

export interface ImplementationLabel {
  tone: Tone;
  label: ImplementationKey;
}

type DeliveryStatusLabels = Record<TicketStatus, ImplementationLabel>;

// Delivery's table, its keys named with their namespace: the one cast, here, on the template
// literal Object.entries cannot keep.
const inDeliveryNamespace = (table: typeof TICKET_STATUS): DeliveryStatusLabels =>
  Object.fromEntries(
    Object.entries(table).map(([status, { tone, label }]) => [
      status,
      { tone, label: `delivery:${label}` },
    ]),
  ) as DeliveryStatusLabels;

// Where a planned ticket is (CONTEXT.md, Implementation state): a draft, published and waiting for
// its blockers, ready, in a session, not claimed by the session that had it; then the status of the
// ticket a resolver claimed, with Delivery's tone and words. Published is ok, as a published plan is.
// Waiting names its blockers (implementation.ts).
export const IMPLEMENTATION_STATE: Record<ImplementationState, ImplementationLabel> = {
  draft: { tone: 'neutral', label: 'plans:implementation.draft' },
  not_requested: { tone: 'ok', label: 'plans:implementation.not_requested' },
  waiting: { tone: 'needs-you', label: 'plans:implementation.waiting' },
  ready: { tone: 'waiting', label: 'plans:implementation.ready' },
  queued: { tone: 'waiting', label: 'plans:implementation.queued' },
  running: { tone: 'accent', label: 'plans:implementation.running' },
  failed: { tone: 'err', label: 'plans:implementation.failed' },
  ...inDeliveryNamespace(TICKET_STATUS),
};

// Who wrote a message of the conversation.
export const SPEAKER: Record<
  PlanMessageRole,
  Exclude<GroupKey<'plans', 'chat.speaker'>, 'chat.speaker.owner'>
> = {
  user: 'chat.speaker.user',
  agent: 'chat.speaker.agent',
  system: 'chat.speaker.system',
};

export const TICKET_TYPE: Record<PlanTicketType, GroupKey<'plans', 'ticketType'>> = {
  story: 'ticketType.story',
  task: 'ticketType.task',
  bug: 'ticketType.bug',
};

export const PRIORITY: Record<Priority, GroupKey<'plans', 'priority'>> = {
  Highest: 'priority.Highest',
  High: 'priority.High',
  Medium: 'priority.Medium',
  Low: 'priority.Low',
  Lowest: 'priority.Lowest',
};

// The badges of a draft that are not a state table: a draft not published, a published ticket
// edited since, a term on the domain page.
export const DRAFT_BADGE = {
  tone: 'neutral',
  label: 'draft',
} as const satisfies ToneLabel<'plans'>;

export const CHANGED_BADGE = {
  tone: 'needs-you',
  label: 'tickets.changed',
} as const satisfies ToneLabel<'plans'>;

export const ON_DOMAIN_PAGE_BADGE = {
  tone: 'ok',
  label: 'terms.onDomainPage',
} as const satisfies ToneLabel<'plans'>;

// What the epic field says under itself, by what is chosen.
export const EPIC_HINT: Record<EpicMode, GroupKey<'plans', 'epic.hint'>> = {
  none: 'epic.hint.none',
  new: 'epic.hint.new',
  existing: 'epic.hint.existing',
};

// The choices offered above the open epics, in their order, with their words.
export const FIXED_EPIC_CHOICES = [
  { mode: 'none', label: 'epic.none' },
  { mode: 'new', label: 'epic.new' },
] as const satisfies readonly { mode: EpicMode; label: GroupKey<'plans', 'epic'> }[];

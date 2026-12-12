import { i18n } from '@/lib/i18n/i18n';
import type { BlockedReason, BuilderStart, StartMode } from './builder-start';
import type { BuilderKey } from './labels';
import { sprintNameOf } from './start-list';
import type { ActorView } from '@tillerly/contracts/actors/actors.types';
import type { ProjectTicketView } from '@tillerly/contracts/builder/project-tickets/project-tickets.types';
import type { RunView } from '@tillerly/contracts/runs/views/views.types';

// What the detail pane of Start Workflow says of the ticket chosen: its line of facts, what
// happens once it starts, and why one that cannot start does not.

// What the detail pane of Start Workflow says of the ticket chosen: its line of facts, what happens
// once it starts, the member's free resolver slots, and why one that cannot start does not.
//
// KEY · type · sprint, the key first and apart: it links to the ticket on its tracker.
export const ticketFactsOf = (ticket: ProjectTicketView, withSprints: boolean): string =>
  [ticket.issueType, sprintNameOf(ticket, withSprints)]
    .filter((fact) => fact !== '')
    .join(i18n.t('builder:separator'));

// What happens after Start, by the way it starts: the slot's line comes last in both.
export const NEXT_STEPS: Record<StartMode, readonly BuilderKey[]> = {
  withPlan: ['start.next.withPlan.plan', 'start.next.withPlan.planner'],
  withoutPlan: ['start.next.withoutPlan.ticket', 'start.next.withoutPlan.branch'],
};

// A session of one of the member's resolvers that holds its slot: running, or queued for it.
const holdsSlot = (run: Pick<RunView, 'actorType' | 'status'>): boolean =>
  run.actorType === 'resolver' && (run.status === 'running' || run.status === 'queued');

export interface ResolverSlots {
  free: number;
  count: number;
}

// The member's resolver slots, and how many run no session now (CONTEXT.md, Slot: one session at a
// time). None until both the actors and the sessions are read.
export const resolverSlotsOf = (
  actors: readonly Pick<ActorView, 'type' | 'slots'>[] | undefined,
  runs: readonly Pick<RunView, 'actorType' | 'status' | 'slot'>[] | undefined,
): ResolverSlots | null => {
  const resolver = actors?.find((actor) => actor.type === 'resolver');
  if (resolver === undefined || runs === undefined) {
    return null;
  }
  const busy = new Set(runs.filter(holdsSlot).map((run) => run.slot)).size;
  return { free: Math.max(resolver.slots - busy, 0), count: resolver.slots };
};

// The last step: a resolver takes the ticket when a slot is free, and how many are, when known.
export const slotLineOf = (slots: ResolverSlots | null): string =>
  slots === null
    ? i18n.t('builder:start.next.slot')
    : i18n.t('builder:start.next.slotNow', { free: slots.free, count: slots.count });

// Why a ticket listed cannot start, in a sentence, and where it leads: its plan, Settings ›
// Projects, or nowhere. An epic is not listed; its sentence keeps the table whole.
export type BlockedLink = 'plan' | 'projects' | 'none';

// label: the few words of its row; sentence: its detail's.
export const BLOCKED: Record<
  BlockedReason,
  { label: BuilderKey; sentence: BuilderKey; link: BlockedLink }
> = {
  ofPlan: { label: 'start.blocked.label.ofPlan', sentence: 'start.blocked.ofPlan', link: 'plan' },
  tracked: {
    label: 'start.blocked.label.tracked',
    sentence: 'start.blocked.tracked',
    link: 'none',
  },
  inProgress: {
    label: 'start.blocked.label.inProgress',
    sentence: 'start.blocked.inProgress',
    link: 'none',
  },
  done: { label: 'start.blocked.label.done', sentence: 'start.blocked.done', link: 'none' },
  epic: { label: 'start.blocked.label.epic', sentence: 'start.blocked.epic', link: 'none' },
  needsRule: {
    label: 'start.blocked.label.needsRule',
    sentence: 'start.blocked.needsRule',
    link: 'projects',
  },
};

// The few words a row says after its summary: why it cannot start; none for one that can.
export const blockedLabelOf = (start: BuilderStart): BuilderKey | null =>
  start.kind === 'blocked' ? BLOCKED[start.reason].label : null;

// What a blocked ticket's sentence names: its plan's title, the project of its resolver.
export const blockedValuesOf = (ticket: ProjectTicketView): { plan: string; project: string } => ({
  plan: ticket.plan?.title ?? '',
  project: ticket.tracked?.projectName ?? '',
});

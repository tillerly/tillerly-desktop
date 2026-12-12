import { i18n } from '@/lib/i18n/i18n';
import { DRAFT_BADGE, ON_DOMAIN_PAGE_BADGE, PRIORITY, type PlansKey } from './labels';
import { isPublishing } from './plan-status';
import { isPublishedTicket } from './publishing';
import { RESOLVER_STARTED } from './implementation';
import type {
  PlanAdrView,
  PlanDetailView,
  PlanDomainTermView,
  PlanTicketView,
} from '@tillerly/contracts/plans/plans.types';

type PlanStatusFact = Pick<PlanDetailView, 'status'>;

// What the drafts of a plan offer and say: the ticket cards, the ADR cards, the domain terms.
//
// While the plan is publishing no draft changes (CONTEXT.md, Plan): no edit, no delete, no add. A
// colleague's plan changes for its owner only: its drafts are read only to the others.
export const draftsEditable = (plan: PlanStatusFact, mine: boolean): boolean =>
  mine && !isPublishing(plan);

// --- Ticket drafts -------------------------------------------------------------------------------

// The plan of an imported ticket: the revision of a Builder ticket, whose T1 is that ticket.
export const isImportedPlan = ({ ticketDrafts }: Pick<PlanDetailView, 'ticketDrafts'>): boolean =>
  ticketDrafts.some((ticket) => ticket.origin === 'imported');

// A ticket can be added while the drafts are editable, except to the plan of an imported ticket:
// that plan revises its one ticket (IMPORTED_PLAN_HOLDS_ONE_TICKET).
export const ticketsAddable = (
  plan: Pick<PlanDetailView, 'status' | 'ticketDrafts'>,
  mine: boolean,
): boolean => draftsEditable(plan, mine) && !isImportedPlan(plan);

// The tab says the planner drafts the tickets until there is one, or one is being added.
export const showsNoTicketYet = (
  { ticketDrafts }: Pick<PlanDetailView, 'ticketDrafts'>,
  adding: boolean,
): boolean => ticketDrafts.length === 0 && !adding;

// The form of a ticket already published keeps its repository and its type.
export const ticketPublished = (ticket: Pick<PlanTicketView, 'ticketKey'> | undefined): boolean =>
  ticket !== undefined && isPublishedTicket(ticket);

// A published ticket cannot leave the plan (CONTEXT.md, Plan).
export const ticketDeletable = (
  plan: PlanStatusFact,
  ticket: Pick<PlanTicketView, 'ticketKey'>,
  mine: boolean,
): boolean => !isPublishedTicket(ticket) && draftsEditable(plan, mine);

const isDefined = <T>(value: T | undefined): value is T => value !== undefined;

// The drafts a ticket waits for, in the order it names them.
export const blockersOf = (
  { ticketDrafts }: Pick<PlanDetailView, 'ticketDrafts'>,
  { blockedBy }: Pick<PlanTicketView, 'blockedBy'>,
): PlanTicketView[] =>
  blockedBy.map((id) => ticketDrafts.find((candidate) => candidate.id === id)).filter(isDefined);

// The drafts a ticket can be blocked by: every other one, whatever its position (the API refuses
// a blocker after it: BLOCKING_ORDER_BROKEN).
export const otherTicketsOf = (
  { ticketDrafts }: Pick<PlanDetailView, 'ticketDrafts'>,
  ticket: Pick<PlanTicketView, 'id'> | undefined,
): PlanTicketView[] => ticketDrafts.filter((candidate) => candidate.id !== ticket?.id);

// The last T<N> a ticket can take: after every other one. The API clamps a higher one.
export const lastPositionOf = (
  { ticketDrafts }: Pick<PlanDetailView, 'ticketDrafts'>,
  ticket: PlanTicketView | undefined,
): number => ticketDrafts.length + (ticket === undefined ? 1 : 0);

export const positionOf = ({ position }: Pick<PlanTicketView, 'position'>): string =>
  i18n.t('plans:tickets.position', { position });

// The line under a ticket's title: its repository, points, priority and, when it has some, its
// blockers.
export const ticketFactsOf = (
  plan: Pick<PlanDetailView, 'ticketDrafts'>,
  ticket: PlanTicketView,
): string => {
  const blockers = blockersOf(plan, ticket);
  const values = {
    repository: ticket.projectName,
    points: i18n.t('plans:tickets.points', { count: ticket.storyPoints }),
    priority: i18n.t(`plans:${PRIORITY[ticket.priority]}` as const),
    blockers: blockers.map(positionOf).join(i18n.t('plans:listSeparator')),
  };
  return blockers.length > 0
    ? i18n.t('plans:tickets.factsBlocked', values)
    : i18n.t('plans:tickets.facts', values);
};

export interface PublishedNote {
  label: Extract<PlansKey, 'ticketForm.published' | 'ticketForm.publishedStarted'>;
  // The ticket's key, which the note names.
  key: string;
}

// What the form of a published ticket explains: saving marks it changed; a resolver that already
// started read the description it had then. Nothing for a draft.
export const publishedNoteOf = (
  ticket: Pick<PlanTicketView, 'ticketKey' | 'implementation'> | undefined,
): PublishedNote | null => {
  if (ticket === undefined || ticket.ticketKey === null) {
    return null;
  }
  return {
    label: RESOLVER_STARTED[ticket.implementation.state]
      ? 'ticketForm.publishedStarted'
      : 'ticketForm.published',
    key: ticket.ticketKey,
  };
};

// --- ADR drafts and domain terms -----------------------------------------------------------------

// A published ADR or domain term is immutable in the plan: change it in the documentation.
export const adrEditable = (
  plan: PlanStatusFact,
  { pageUrl }: Pick<PlanAdrView, 'pageUrl'>,
  mine: boolean,
): boolean => pageUrl === null && draftsEditable(plan, mine);

export const termEditable = (
  plan: PlanStatusFact,
  { publishedAt }: Pick<PlanDomainTermView, 'publishedAt'>,
  mine: boolean,
): boolean => publishedAt === null && draftsEditable(plan, mine);

// A term on the domain page says so; any other is a draft.
export const termBadgeOf = ({ publishedAt }: Pick<PlanDomainTermView, 'publishedAt'>) =>
  publishedAt === null ? DRAFT_BADGE : ON_DOMAIN_PAGE_BADGE;

// A draft term has its actions while it is not being edited.
export const termActionsShown = (
  plan: PlanStatusFact,
  term: Pick<PlanDomainTermView, 'publishedAt'>,
  editing: boolean,
  mine: boolean,
): boolean => termEditable(plan, term, mine) && !editing;

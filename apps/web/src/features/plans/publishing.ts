import type { PublishPlanBody } from '@tillerly/contracts/plans/publishing/publishing.types';
import { i18n } from '@/lib/i18n/i18n';
import { list } from '@tillerly/ui/lib/format/format';
import { isPublishing } from './plan-status';
import { openQuestionsOf } from './questions';
import type { GroupKey } from '@/lib/i18n/keys';
import type { PlanDetailView, PlanTicketView } from '@tillerly/contracts/plans/plans.types';

// What Publish and Implement offer on a plan's page. The API decides (PlanPublishingService.start,
// PlanImplementationService.request): the page only says what it would refuse.

type PlanDrafts = Pick<
  PlanDetailView,
  'ticketDrafts' | 'adrDrafts' | 'domainTermDrafts' | 'documentationLeftOut'
>;

type PublishFacts = PlanDrafts & Pick<PlanDetailView, 'status' | 'activeRun' | 'questions'>;

// What Publish and Implement offer, a plan's drafts and tickets read: the unpublished, left-out,
// changed and failed counts, `canPublish`, which of the two the plan's foot offers, the button's
// word and question, the confirmation's warning and word, Publish's body, `isImplementable`, the
// Implement word and tooltip.
export const isPublishedTicket = ({ ticketKey }: Pick<PlanTicketView, 'ticketKey'>): boolean =>
  ticketKey !== null;

// A published ticket edited in the plan, or moved: publishing again updates it on its tracker.
export const isChangedTicket = (ticket: Pick<PlanTicketView, 'ticketKey' | 'changedAt'>): boolean =>
  isPublishedTicket(ticket) && ticket.changedAt !== null;

// The ADRs and domain terms not published yet that the plan's Documentation has no page for: Publish
// leaves them out, once the member agrees (documentationLeftOut, the API's count).
export const leftOutCountOf = ({
  documentationLeftOut,
}: Pick<PlanDrafts, 'documentationLeftOut'>) =>
  documentationLeftOut.adrs + documentationLeftOut.domainTerms;

// The drafts the publisher has still to create, by kind: a ticket with no key, an ADR with no page, a
// term not on the domain page — but those its Documentation has no page for, which it leaves out.
interface Unpublished {
  tickets: number;
  adrs: number;
  terms: number;
}

const unpublishedOf = (plan: PlanDrafts): Unpublished => ({
  tickets: plan.ticketDrafts.filter((ticket) => !isPublishedTicket(ticket)).length,
  adrs:
    plan.adrDrafts.filter((adr) => adr.pageUrl === null).length - plan.documentationLeftOut.adrs,
  terms:
    plan.domainTermDrafts.filter((term) => term.publishedAt === null).length -
    plan.documentationLeftOut.domainTerms,
});

export const unpublishedCountOf = (plan: PlanDrafts): number => {
  const { tickets, adrs, terms } = unpublishedOf(plan);
  return tickets + adrs + terms;
};

export const changedCountOf = ({ ticketDrafts }: Pick<PlanDetailView, 'ticketDrafts'>): number =>
  ticketDrafts.filter(isChangedTicket).length;

// Why Publish waits, the first rule that does not hold: a plan publishes once it has a ticket, no
// question of the planner is open (D146), something is left to publish, no planner turn or publisher
// session is queued or running — one waiting for its machine included —, and it is not being
// published. The line under Publish says it, so that the button never greys out in silence.
export type PublishWait = 'noTicket' | 'questions' | 'nothingNew' | 'sessionActive' | 'publishing';

const PUBLISH_RULES: readonly { holds: (plan: PublishFacts) => boolean; wait: PublishWait }[] = [
  { holds: (plan) => plan.ticketDrafts.length > 0, wait: 'noTicket' },
  { holds: (plan) => openQuestionsOf(plan.questions).length === 0, wait: 'questions' },
  { holds: (plan) => unpublishedCountOf(plan) + changedCountOf(plan) > 0, wait: 'nothingNew' },
  { holds: (plan) => plan.activeRun === null, wait: 'sessionActive' },
  { holds: (plan) => !isPublishing(plan), wait: 'publishing' },
];

export const publishWaitOf = (plan: PublishFacts): PublishWait | null =>
  PUBLISH_RULES.find((rule) => !rule.holds(plan))?.wait ?? null;

export const canPublish = (plan: PublishFacts): boolean => publishWaitOf(plan) === null;

type PublishAction = 'publish' | 'again' | 'changes';

const publishActionOf = (plan: PublishFacts): PublishAction => {
  if (plan.status === 'publish_failed') {
    return 'again';
  }
  if (unpublishedCountOf(plan) === 0 && changedCountOf(plan) > 0) {
    return 'changes';
  }
  return 'publish';
};

const UNPUBLISHED_KIND: Record<keyof Unpublished, GroupKey<'plans', 'plan.publish.kinds'>> = {
  tickets: 'plan.publish.kinds.tickets',
  adrs: 'plan.publish.kinds.adrs',
  terms: 'plan.publish.kinds.terms',
};

const KINDS: readonly (keyof Unpublished)[] = ['tickets', 'adrs', 'terms'];

// What publishing writes, as the button names it: "2 tickets, 1 ADR and 1 term"; empty for nothing.
const unpublishedWordsOf = (plan: PlanDrafts): string => {
  const unpublished = unpublishedOf(plan);
  return list(
    KINDS.filter((kind) => unpublished[kind] > 0).map((kind) =>
      i18n.t(`plans:${UNPUBLISHED_KIND[kind]}` as const, { count: unpublished[kind] }),
    ),
  );
};

const PUBLISH_LABEL: Record<PublishAction, (plan: PublishFacts) => string> = {
  publish: (plan) => {
    const what = unpublishedWordsOf(plan);
    return what === ''
      ? i18n.t('plans:plan.publish.action.publish')
      : i18n.t('plans:plan.publish.action.publishWhat', { what });
  },
  again: () => i18n.t('plans:plan.publish.action.again'),
  changes: () => i18n.t('plans:plan.publish.action.changes'),
};

// The word of the button: what it publishes, publishing again a partly published plan,
// publishing only changes once every draft is published.
export const publishLabelOf = (plan: PublishFacts): string =>
  PUBLISH_LABEL[publishActionOf(plan)](plan);

// The drafts the publisher could not write, each saying why under it: Publish again names them.
export const failedCountOf = (
  plan: Pick<PlanDetailView, 'ticketDrafts' | 'adrDrafts' | 'domainTermDrafts'>,
): number =>
  plan.ticketDrafts.filter((ticket) => ticket.publishError !== null).length +
  plan.adrDrafts.filter((adr) => adr.publishError !== null).length +
  plan.domainTermDrafts.filter((term) => term.publishError !== null).length;

// What the foot of the detail pane offers: Publish while something is left to publish or
// nothing is published yet; once every draft is, Implement.
export type PlanFootAction = 'publish' | 'implement';

export const footActionOf = (plan: PublishFacts): PlanFootAction =>
  isImplementable(plan) && unpublishedCountOf(plan) + changedCountOf(plan) === 0
    ? 'implement'
    : 'publish';

// The line under Publish: why it waits, or the promise that nothing leaves before it.
const PUBLISH_NOTE: Record<PublishWait, GroupKey<'plans', 'plan.publish.note'>> = {
  noTicket: 'plan.publish.note.noTicket',
  questions: 'plan.publish.note.questions',
  nothingNew: 'plan.publish.note.nothingNew',
  sessionActive: 'plan.publish.note.sessionActive',
  publishing: 'plan.publish.note.publishing',
};

export const publishNoteOf = (plan: PublishFacts): GroupKey<'plans', 'plan.publish.note'> => {
  const wait = publishWaitOf(plan);
  return wait === null ? 'plan.publish.note.nothingLeaves' : PUBLISH_NOTE[wait];
};

type PublishTitle = 'nothing' | 'drafts' | 'changed' | 'both';

const PUBLISH_TITLE: Record<PublishTitle, GroupKey<'plans', 'plan.publish.title'>> = {
  nothing: 'plan.publish.title.nothing',
  drafts: 'plan.publish.title.drafts',
  changed: 'plan.publish.title.changed',
  both: 'plan.publish.title.both',
};

const publishTitlePartOf = (unpublished: number, changed: number): PublishTitle => {
  if (unpublished > 0 && changed > 0) {
    return 'both';
  }
  if (unpublished > 0) {
    return 'drafts';
  }
  if (changed > 0) {
    return 'changed';
  }
  return 'nothing';
};

// The question before publishing: what the publisher writes, each count with its noun.
export const publishTitleOf = (plan: PublishFacts): string => {
  const unpublished = unpublishedCountOf(plan);
  const changed = changedCountOf(plan);
  return i18n.t(`plans:${PUBLISH_TITLE[publishTitlePartOf(unpublished, changed)]}` as const, {
    drafts: i18n.t('plans:plan.publish.drafts', { count: unpublished }),
    changed: i18n.t('plans:plan.publish.changedTickets', { count: changed }),
  });
};

type PublishConfirm = 'complete' | 'withoutDocumentation';

const PUBLISH_CONFIRM: Record<
  PublishConfirm,
  {
    description: GroupKey<'plans', 'plan.publish.description'>;
    confirm: GroupKey<'plans', 'plan.publish.confirm'>;
  }
> = {
  complete: {
    description: 'plan.publish.description.complete',
    confirm: 'plan.publish.confirm.complete',
  },
  withoutDocumentation: {
    description: 'plan.publish.description.withoutDocumentation',
    confirm: 'plan.publish.confirm.withoutDocumentation',
  },
};

const publishConfirmOf = (plan: Pick<PlanDrafts, 'documentationLeftOut'>): PublishConfirm =>
  leftOutCountOf(plan) > 0 ? 'withoutDocumentation' : 'complete';

// What the confirmation says, and its button: with drafts left out, it names them and asks to
// publish without them.
export const publishDescriptionOf = (plan: Pick<PlanDrafts, 'documentationLeftOut'>): string =>
  i18n.t(`plans:${PUBLISH_CONFIRM[publishConfirmOf(plan)].description}` as const, {
    leftOut: i18n.t('plans:plan.publish.leftOut', { count: leftOutCountOf(plan) }),
  });

export const publishConfirmLabelOf = (
  plan: Pick<PlanDrafts, 'documentationLeftOut'>,
): GroupKey<'plans', 'plan.publish.confirm'> => PUBLISH_CONFIRM[publishConfirmOf(plan)].confirm;

// What Publish sends: the member agreed to leave out what the confirmation named.
export const publishBodyOf = (plan: Pick<PlanDrafts, 'documentationLeftOut'>): PublishPlanBody => ({
  withoutDocumentation: leftOutCountOf(plan) > 0,
});

// Implement is offered once a ticket is on its tracker (the API refuses before: PLAN_NOT_PUBLISHED).
export const isImplementable = ({ ticketDrafts }: Pick<PlanDetailView, 'ticketDrafts'>): boolean =>
  ticketDrafts.some(isPublishedTicket);

type ImplementRequest = 'requested' | 'notRequested';

const implementRequestOf = ({
  implementationRequestedAt,
}: Pick<PlanDetailView, 'implementationRequestedAt'>): ImplementRequest =>
  implementationRequestedAt === null ? 'notRequested' : 'requested';

const IMPLEMENT_LABEL: Record<ImplementRequest, GroupKey<'plans', 'plan.implement.action'>> = {
  notRequested: 'plan.implement.action.notRequested',
  requested: 'plan.implement.action.requested',
};

const IMPLEMENT_HINT: Record<
  ImplementRequest | 'unpublished',
  GroupKey<'plans', 'plan.implement.hint'>
> = {
  unpublished: 'plan.implement.hint.unpublished',
  notRequested: 'plan.implement.hint.notRequested',
  requested: 'plan.implement.hint.requested',
};

type ImplementFacts = Pick<PlanDetailView, 'ticketDrafts' | 'implementationRequestedAt'>;

// Once implementation is requested, the button starts the ready tickets again.
export const implementLabelOf = (
  plan: ImplementFacts,
): GroupKey<'plans', 'plan.implement.action'> => IMPLEMENT_LABEL[implementRequestOf(plan)];

// Its tooltip: publish first, or what implementing does.
export const implementHintOf = (plan: ImplementFacts): GroupKey<'plans', 'plan.implement.hint'> =>
  IMPLEMENT_HINT[isImplementable(plan) ? implementRequestOf(plan) : 'unpublished'];

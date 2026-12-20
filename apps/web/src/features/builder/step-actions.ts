import type {
  BuilderStep,
  BuilderStepViewState,
  BuilderTicketView,
} from '@tillerly/contracts/builder/builder.types';
import type { FollowUpKind } from '@tillerly/contracts/work/work.types';
import { askOf } from './ticket-ask';
import { actingStepOf } from './ticket-groups';

// What the box of a Step offers the member: the action that already exists for that case
// (CONTEXT.md decisions), or nothing.
export type StepAction =
  'openPlan' | 'resume' | 'fixBuild' | 'readComments' | 'openWork' | 'qaDone' | 'none';

// What a Step offers in a state: an action of its own, or Resume on the ticket a resolver holds —
// named by what it starts — with the plan's page (Start again) or nothing when it cannot be resumed,
// or Fix the build alone, with the Work page otherwise.
type StepOffer =
  Exclude<StepAction, ResumedAction> | 'resumeElsePlan' | 'resumeElseNothing' | 'fixElseWork';

type ResumedAction = (typeof RESUMED_ACTION)[FollowUpKind];

// Resume, named by what it starts on the Delivery ticket (deliveryTicket.resumeAs): a resumption, a
// fix of the red build, or a review of the open pull request's comments (D81).
const RESUMED_ACTION = {
  resume: 'resume',
  fix_build: 'fixBuild',
  review: 'readComments',
} as const satisfies Record<FollowUpKind, StepAction>;

// A pull request waiting for the member: a red build is fixed from here, even while the ticket
// waits for a human; a question, or a pull request to open, is on the Work page.
const WAITING_ACTION = {
  resume: 'openWork',
  fix_build: 'fixBuild',
  review: 'openWork',
} as const satisfies Record<FollowUpKind, StepAction>;

type OfferFacts = Pick<BuilderTicketView, 'deliveryTicket' | 'planId'>;

const fallbackOf = ({ planId }: Pick<BuilderTicketView, 'planId'>): StepAction =>
  planId ? 'openPlan' : 'none';

const resumedOr = (
  { deliveryTicket }: OfferFacts,
  otherwise: StepAction,
  actions: Record<FollowUpKind, StepAction> = RESUMED_ACTION,
): StepAction => {
  const kind = deliveryTicket?.resumeAs;
  return kind ? actions[kind] : otherwise;
};

// What each offer gives the ticket now.
const OFFERED: Record<StepOffer, (ticket: OfferFacts) => StepAction> = {
  openPlan: () => 'openPlan',
  openWork: () => 'openWork',
  qaDone: () => 'qaDone',
  none: () => 'none',
  resumeElsePlan: (ticket) => resumedOr(ticket, fallbackOf(ticket)),
  resumeElseNothing: (ticket) => resumedOr(ticket, 'none'),
  fixElseWork: (ticket) => resumedOr(ticket, 'openWork', WAITING_ACTION),
};

// By Step, then by state: the revision and the publisher live on the plan's page; a resolver that
// stopped and a red build are resumed, else the plan's page offers Start again; an open pull
// request is resumed too — its comments read, the member's own included, or its red build
// fixed — and offers nothing while a session is on it; a human action waits on the Work page, but a
// red build is fixed here first; QA is done here.
const OFFERS: Record<BuilderStep, Partial<Record<BuilderStepViewState, StepOffer>>> = {
  plan: { needs_you: 'openPlan', failed: 'openPlan', running: 'openPlan' },
  publish: { pending: 'openPlan', failed: 'openPlan' },
  resolve: { failed: 'resumeElsePlan', needs_you: 'resumeElsePlan' },
  pull_request: { needs_you: 'fixElseWork', waiting: 'resumeElseNothing' },
  ci: { failed: 'resumeElsePlan' },
  qa: { needs_you: 'qaDone' },
  merge: {},
};

// On a colleague's ticket only what reads remains: its plan's page; the rest acts on it, which only
// its owner does.
const COLLEAGUE_ACTION: Record<StepAction, StepAction> = {
  openPlan: 'openPlan',
  resume: 'none',
  fixBuild: 'none',
  readComments: 'none',
  openWork: 'none',
  qaDone: 'none',
  none: 'none',
};

type ActionFacts = Pick<BuilderTicketView, 'status' | 'steps' | 'deliveryTicket' | 'planId'>;

// The action of a Step, for the ticket's owner (mine) or a colleague; none for no Step (a ticket
// whose flow ended has no current one).
export const stepActionOf = (
  ticket: ActionFacts,
  step: BuilderStep | null,
  mine: boolean,
): StepAction => {
  const view = ticket.steps.find((candidate) => candidate.step === step);
  const offer =
    ticket.status === 'active' && view ? (OFFERS[view.step][view.state] ?? 'none') : 'none';
  const owned = OFFERED[offer](ticket);
  return mine ? owned : COLLEAGUE_ACTION[owned];
};

// The action of the Step that waits for the member (actingStepOf): what the row and the
// ticket's page offer first. None once its flow ended.
export const actingActionOf = (
  ticket: ActionFacts & Pick<BuilderTicketView, 'currentStep'>,
  mine: boolean,
): StepAction => stepActionOf(ticket, actingStepOf(ticket)?.step ?? null, mine);

// What the ticket's page offers beside it: the Pull request Step's action when the Step that waits
// is another one — Read the comments beside QA done while the pull request is open.
export const pullRequestActionOf = (
  ticket: ActionFacts & Pick<BuilderTicketView, 'currentStep'>,
  mine: boolean,
): StepAction => {
  const action = stepActionOf(ticket, 'pull_request', mine);
  return action === actingActionOf(ticket, mine) ? 'none' : action;
};

// What the foot of the ticket's page offers while nothing asks the member: the Pull request Step's
// action — Read the comments, or Fix the build on a red build — while its pull request waits on the
// reviewers and no session is on it. None while the ask card is shown: it offers its own.
export const waitingActionOf = (
  ticket: ActionFacts & Pick<BuilderTicketView, 'currentStep'>,
  mine: boolean,
): StepAction => (askOf(ticket) === null ? stepActionOf(ticket, 'pull_request', mine) : 'none');

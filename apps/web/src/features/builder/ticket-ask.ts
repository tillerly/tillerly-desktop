import type {
  BuilderStep,
  BuilderStepViewState,
  BuilderTicketView,
} from '@tillerly/contracts/builder/builder.types';
import type { BuilderKey } from './labels';
import { actingStepOf } from './ticket-groups';

// What a Builder ticket asks of the member, in the black card at the foot of its page: the
// Step that waits for them, what it waits for, and why it failed when it did. Its actions are the
// Step's own (step-actions.ts).

type AskState = Extract<BuilderStepViewState, 'needs_you' | 'failed'>;

const ASK_STATES: readonly AskState[] = ['needs_you', 'failed'];

const isAskState = (state: BuilderStepViewState): state is AskState =>
  ASK_STATES.some((asking) => asking === state);

const ASK_TITLE: Record<AskState, BuilderKey> = {
  needs_you: 'ask.title.needs_you',
  failed: 'ask.title.failed',
};

// One sentence per Step and state: what happened, and where the member acts on it.
const ASK_TEXT: Record<BuilderStep, Record<AskState, BuilderKey>> = {
  plan: { needs_you: 'ask.plan.needs_you', failed: 'ask.plan.failed' },
  publish: { needs_you: 'ask.publish.needs_you', failed: 'ask.publish.failed' },
  resolve: { needs_you: 'ask.resolve.needs_you', failed: 'ask.resolve.failed' },
  pull_request: { needs_you: 'ask.pull_request.needs_you', failed: 'ask.pull_request.failed' },
  ci: { needs_you: 'ask.ci.needs_you', failed: 'ask.ci.failed' },
  qa: { needs_you: 'ask.qa.needs_you', failed: 'ask.qa.failed' },
  merge: { needs_you: 'ask.merge.needs_you', failed: 'ask.merge.failed' },
};

// The ask of a Builder ticket, in the black card at the foot of its page (`askOf`): the Step that
// waits for the member or failed, its title and sentence, and its error.
export interface TicketAsk {
  step: BuilderStep;
  title: BuilderKey;
  text: BuilderKey;
  // The Step's own error, as the API said it.
  error: string | null;
}

// The ask of an active ticket whose Step waits for the member or failed; none otherwise.
export const askOf = (
  ticket: Pick<BuilderTicketView, 'status' | 'steps' | 'currentStep'>,
): TicketAsk | null => {
  const acting = actingStepOf(ticket);
  if (ticket.status !== 'active' || acting === null || !isAskState(acting.state)) {
    return null;
  }
  return {
    step: acting.step,
    title: ASK_TITLE[acting.state],
    text: ASK_TEXT[acting.step][acting.state],
    error: acting.detail.error ?? null,
  };
};

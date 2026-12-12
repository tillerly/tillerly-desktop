import type { ParseKeys } from 'i18next';
import { authorOf } from './human-action-author';
import { startOf } from './human-action-start';
import { HUMAN_ACTION_AUTHOR } from './labels';
import type { HumanActionView } from '@tillerly/contracts/work/human-actions/human-actions.types';

// What a human action asks, as Work shows it: its title is the first line of its message, the
// rest is the ask; its one primary action is derived from what it names.

const LINE_BREAK = /\r?\n/;

// What a human action asks, as Work shows it: its title and the rest of its message, its one
// primary action, and who asks.
//
// The first line of the message: the row's title and the detail's heading.
export const titleOf = ({ message }: Pick<HumanActionView, 'message'>): string =>
  message.split(LINE_BREAK)[0]?.trim() ?? '';

// The lines after the first, as the agent wrote them; nothing when the message is one line.
export const bodyOf = ({ message }: Pick<HumanActionView, 'message'>): string =>
  message.split(LINE_BREAK).slice(1).join('\n').trim();

export type PrimaryAction = 'openPullRequest' | 'startWorkflow' | 'copyMessage';

// Its pull request's page when it names one; Start Workflow for a bug the triage filed and asks to
// groom; else the message, copied, for wherever it is to be pasted.
export const primaryActionOf = (action: HumanActionView): PrimaryAction => {
  if (action.pullRequestUrl !== null) {
    return 'openPullRequest';
  }
  return startOf(action) === null ? 'copyMessage' : 'startWorkflow';
};

export interface Asker {
  label: ParseKeys<'delivery'>;
  slot: number;
}

// Who asks, as a row and the card name them: Resolver N, Triage, or the Dashboard.
export const askerOf = (action: Pick<HumanActionView, 'actorType' | 'slot'>): Asker => {
  const { author, slot } = authorOf(action);
  return { label: HUMAN_ACTION_AUTHOR[author], slot };
};

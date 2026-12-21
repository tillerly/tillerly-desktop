import type {
  PlanDetailView,
  PlanMessageRole,
  PlanMessageView,
} from '@tillerly/contracts/plans/plans.types';
import { i18n } from '@/lib/i18n/i18n';
import { isHolderPlan } from './holder';
import { SPEAKER } from './labels';
import type { GroupKey } from '@/lib/i18n/keys';
import type { PlanActiveRun } from '@tillerly/contracts/runs/runs.types';
import type { OwnerView } from '@tillerly/contracts/tenancy/tenancy.types';

// The conversation with the planner: how each message sits, what a turn in progress says, and how
// the composer sends.
//
// The conversation reads as one column: it scrolls to the human's last message.
export const SCROLL_ANCHOR: Record<PlanMessageRole, boolean> = {
  user: true,
  agent: false,
  system: false,
};

// The session that wrote an answer or a message of the dashboard; a message of the human names the
// turn that read it, which is not a link.
export const sessionOf = ({
  role,
  runId,
}: Pick<PlanMessageView, 'role' | 'runId'>): string | null => (role === 'user' ? null : runId);

type WorkingPhase = 'running' | 'queued';

export type Answering = { phase: 'waiting'; reason: string } | { phase: WorkingPhase };

// A planner turn: waiting for what its blocked reason names, thinking, or about to start.
export const answeringOf = ({
  status,
  blockedReason,
}: Pick<PlanActiveRun, 'status' | 'blockedReason'>): Answering => {
  if (blockedReason) {
    return { phase: 'waiting', reason: blockedReason };
  }
  return { phase: status === 'running' ? 'running' : 'queued' };
};

export const ANSWERING_LINE: Record<WorkingPhase, GroupKey<'plans', 'chat.answering'>> = {
  running: 'chat.answering.running',
  queued: 'chat.answering.queued',
};

// While the planner answers, a message waits for the next turn.
export const composerPlaceholderOf = (
  answering: PlanActiveRun | null,
): GroupKey<'plans', 'chat.placeholder'> =>
  answering === null ? 'chat.placeholder.idle' : 'chat.placeholder.answering';

// The composer empties as a message is sent, so the next one can be written while it is on its way.
// A message the API refused comes back, before what was typed meanwhile.
export const draftAfterRefusal = ({ sent, typed }: { sent: string; typed: string }): string =>
  typed.trim() === '' ? sent : `${sent}\n\n${typed}`;

// ⌘ Enter, or Ctrl Enter, sends.
export const isSendShortcut = ({
  key,
  metaKey,
  ctrlKey,
}: {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
}): boolean => key === 'Enter' && (metaKey || ctrlKey);

// Beside Send: that the recommendations are picked while the planner asks (D146), else the keys
// that send.
export const composerHintOf = (openCount: number): 'preselected' | 'shortcut' =>
  openCount > 0 ? 'preselected' : 'shortcut';

// The brief opens the conversation: its byline says so.
export const isBrief = (index: number, { role }: Pick<PlanMessageView, 'role'>): boolean =>
  index === 0 && role === 'user';

// The byline's speaker of the brief, the conversation's first message; none for any other. The brief
// of the plan Tillerly opens to hold a Builder ticket's ticket (its T1 imported) is Tillerly's: the
// service wrote it, never the person.
export const briefByOf = (
  index: number,
  message: Pick<PlanMessageView, 'role'>,
  plan: Pick<PlanDetailView, 'ticketDrafts' | 'owner'>,
  mine: boolean,
): string | null => {
  if (!isBrief(index, message)) {
    return null;
  }
  return plan.ticketDrafts.some((ticket) => ticket.origin === 'imported')
    ? i18n.t('plans:chat.speaker.tillerly')
    : speakerOf(message, plan.owner, mine);
};

// Send says how many answers it sends with the message, once the member picked some.
export const sendLabelOf = (answerCount: number): GroupKey<'plans', 'chat.send'> =>
  answerCount > 0 ? 'chat.send.answers' : 'chat.send.message';

// Who wrote a message, as its byline names them: the human's are "You" on the viewer's own plan, and
// its owner's name on a colleague's; the planner's and the dashboard's as always.
export const speakerOf = (
  { role }: Pick<PlanMessageView, 'role'>,
  owner: OwnerView,
  mine: boolean,
): string =>
  role === 'user' && !mine
    ? i18n.t('plans:chat.speaker.owner', { name: owner.name })
    : i18n.t(`plans:${SPEAKER[role]}` as const);

// What a message says: on the viewer's own plan, the dashboard's notice of what they did names them
// "You" ("Ada added api to the plan." reads "You added api to the plan."); every other message
// as written.
export const messageTextOf = (
  { role, content }: Pick<PlanMessageView, 'role' | 'content'>,
  owner: OwnerView,
  mine: boolean,
): string => {
  const ownerFirst = `${owner.name} `;
  if (role !== 'system' || !mine || !content.startsWith(ownerFirst)) {
    return content;
  }
  return `${i18n.t('plans:chat.speaker.user')} ${content.slice(ownerFirst.length)}`;
};

// Which conversation a plan's page shows: its owner's, a colleague's, or none on the plan of a ticket
// started without a plan, which no planner answers.
export type PlanConversation = 'owner' | 'colleague' | 'holder';

export const conversationOf = (
  plan: Pick<PlanDetailView, 'builderTicket'>,
  mine: boolean,
): PlanConversation => {
  if (isHolderPlan(plan)) {
    return 'holder';
  }
  return mine ? 'owner' : 'colleague';
};

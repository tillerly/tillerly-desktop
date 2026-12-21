import { useState, type ComponentType, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useIsMine } from '@/features/members';
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from '@tillerly/ui/atoms/message-scroller';
import { briefByOf, conversationOf, type PlanConversation, SCROLL_ANCHOR } from '../chat';
import { plannerRunOf } from '../plan-status';
import {
  answersOf,
  NO_PICKS,
  openQuestionsOf,
  pickOf,
  questionsLockOf,
  UNPICKED,
  withChoice,
  withOwn,
} from '../questions';
import { AnsweringBubble } from './AnsweringBubble';
import { ChatComposer } from './ChatComposer';
import { ChatMessage } from './ChatMessage';
import { OpenQuestions } from './OpenQuestions';
import { QuestionsAnnouncer } from './QuestionsAnnouncer';
import type { PlanDetailView } from '@tillerly/contracts/plans/plans.types';

interface StreamProps {
  plan: PlanDetailView;
  mine: boolean;
  // What follows the turns: the planner's open questions.
  questions: ReactNode;
}

// The reading column: the brief, each turn and the dashboard's notices, the turn in progress,
// then the open questions; it opens at its end.
const Stream = ({ plan, mine, questions }: StreamProps) => (
  <MessageScrollerProvider autoScroll defaultScrollPosition="end">
    <MessageScroller className="min-h-0 flex-1">
      <MessageScrollerViewport>
        <MessageScrollerContent className="mx-auto w-full max-w-reading gap-6 px-6 py-8">
          {plan.messages.map((message, index) => (
            <MessageScrollerItem
              key={message.id}
              messageId={message.id}
              scrollAnchor={SCROLL_ANCHOR[message.role]}
            >
              <ChatMessage
                message={message}
                owner={plan.owner}
                mine={mine}
                briefBy={briefByOf(index, message, plan, mine)}
              />
            </MessageScrollerItem>
          ))}
          <AnsweringBubble run={plannerRunOf(plan)} />
          {questions}
        </MessageScrollerContent>
      </MessageScrollerViewport>
      <MessageScrollerButton />
    </MessageScroller>
  </MessageScrollerProvider>
);

// The owner's conversation: the questions answered in the column, each on its recommendation until
// they choose (D146), the answers sent with the composer's message, at the foot.
const OwnerConversation = ({ plan }: { plan: PlanDetailView }) => {
  const [picks, setPicks] = useState(NO_PICKS);
  const answering = plannerRunOf(plan);
  const open = openQuestionsOf(plan.questions);
  return (
    <>
      <Stream
        plan={plan}
        mine
        questions={
          <OpenQuestions
            open={open}
            pickOf={(id) => pickOf(picks, id)}
            lock={questionsLockOf(answering)}
            onChoose={(id, choice) => setPicks((current) => withChoice(current, id, choice))}
            onWrite={(id, own) => setPicks((current) => withOwn(current, id, own))}
          />
        }
      />
      <div className="shrink-0 border-t">
        <ChatComposer
          planId={plan.id}
          answering={answering}
          answers={answersOf(open, picks)}
          openCount={open.length}
          onSent={() => setPicks(NO_PICKS)}
        />
        <QuestionsAnnouncer open={open} />
      </div>
    </>
  );
};

// No answer is picked on a colleague's plan: its owner alone answers.
const NOT_ANSWERED = () => undefined;

// A colleague's conversation: read, the open questions shown so that what the planner
// waits for is seen, never answered — no composer.
const ColleagueConversation = ({ plan }: { plan: PlanDetailView }) => (
  <Stream
    plan={plan}
    mine={false}
    questions={
      <OpenQuestions
        open={openQuestionsOf(plan.questions)}
        pickOf={() => UNPICKED}
        lock="colleague"
        onChoose={NOT_ANSWERED}
        onWrite={NOT_ANSWERED}
      />
    }
  />
);

// The plan of a ticket started without a plan: what it holds, and no composer — there is no planner.
const HolderConversation = ({ plan }: { plan: PlanDetailView }) => {
  const { t } = useTranslation('plans');
  return (
    <>
      <Stream plan={plan} mine={useIsMine()(plan.owner)} questions={null} />
      <p className="shrink-0 border-t px-6 py-4 text-center text-sm text-text-2">
        {t('chat.holder')}
      </p>
    </>
  );
};

const CONVERSATION_OF: Record<PlanConversation, ComponentType<{ plan: PlanDetailView }>> = {
  owner: OwnerConversation,
  colleague: ColleagueConversation,
  holder: HolderConversation,
};

// The conversation with the planner, in the main pane: the owner's, which they answer, a
// colleague's, which they read, or none — a plan that only holds a Builder ticket's.
export const PlanChat = ({ plan }: { plan: PlanDetailView }) => {
  const Conversation = CONVERSATION_OF[conversationOf(plan, useIsMine()(plan.owner))];
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Conversation plan={plan} />
    </div>
  );
};

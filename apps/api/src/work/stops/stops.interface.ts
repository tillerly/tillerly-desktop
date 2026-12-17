import type { RunFailureKind } from '@tillerly/runner/protocol/runs/runs.types';
import type { OwnerRef } from '../../tenancy/tenancy.interface';
import type { PlanQuestionInput } from '../../plans/plans.types';
import type { TicketRecord, TicketSessions } from '../work.interface';

// What a resolver asks through ask_questions: its ticket, what it tried, 1 to 3 questions.
export interface AskInput {
  owner: OwnerRef;
  projectId: string;
  slot: number;
  runId: string;
  key: string;
  tried: string;
  questions: PlanQuestionInput[];
}

// What an answer is checked against, read before its write: the human action as it is (null when
// the organization has none of this id), and the questions the answers name.
export interface AnswerFacts {
  id: string;
  viewer: OwnerRef;
  asked: AskedHumanAction | null;
  answered: readonly string[];
  // The ticket it asks on, which the answer resumes: null when it is not tracked.
  ticket: TicketSessions | null;
}

// A human action with questions, as an answer reads it.
export interface AskedHumanAction {
  ownerId: string;
  done: boolean;
  projectId: string;
  ticketKey: string | null;
  questionIds: string[];
}

// The answers of the last questions a session asked on a ticket: what its resumption reads.
export interface TicketAnswers {
  ticketKey: string;
  answers: { question: string; answer: string }[];
}

// A failed resolver session's Needs you, from its RunFinished.
export interface FailedSessionInput {
  owner: OwnerRef;
  projectId: string;
  slot: number;
  runId: string;
  // The tickets it worked on, in no order, and the one it followed up or was started for.
  ticketKeys: readonly string[];
  startedFor: string | null;
  failureKind: RunFailureKind;
  error: string;
}

// What says which ticket a failed session asks about: those it worked on as they are now, and the one
// it was started for.
export interface FailedTicketFacts {
  worked: readonly Pick<TicketRecord, 'key' | 'status' | 'updatedAt'>[];
  startedFor: string | null;
}

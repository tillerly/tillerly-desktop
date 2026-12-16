import { Injectable } from '@nestjs/common';
import { CodeHostsService } from '../../connectors/code-hosts/code-hosts.service';
import type { NewDomainEvent } from '../../domain-events/domain-events.interface';
import type { Prisma } from '../../generated/prisma/client';
import type { OwnerRef } from '../../tenancy/tenancy.interface';
import type { PlanQuestionInput } from '../../plans/plans.types';
import { FIX_PAGES } from '../stops/stops.constants';
import type { AskedHumanAction, TicketAnswers } from '../stops/stops.interface';
import type { AddHumanActionInput, HumanActionKey } from './human-actions.interface';
import type {
  AnsweredActionRow,
  AskedActionRow,
  HumanActionRow,
  StopQuestionRow,
  StopRow,
} from './prisma/prisma-human-action.types';
import type { SessionStopView, StopQuestionView } from '../stops/stops.types';
import type { HumanActionView } from './human-actions.types';

// A human action between its rows and what Work answers: the selects of its reads — with a stopped
// session's questions and failure (D159) —, and HumanActionMapper, which builds its view, its key,
// the event of its opening and its answers.
//
// A session's questions with their options, in order (D159).
export const stopQuestionsSelect = {
  select: {
    id: true,
    question: true,
    recommendation: true,
    why: true,
    answer: true,
    answeredAt: true,
    options: { select: { text: true }, orderBy: { position: 'asc' } },
  },
  orderBy: { position: 'asc' },
} satisfies Prisma.HumanAction$questionsArgs;

// What a session that stopped or failed left on its human action (D159).
export const stopSelect = {
  id: true,
  done: true,
  tried: true,
  failureKind: true,
  questions: stopQuestionsSelect,
} satisfies Prisma.HumanActionSelect;

export const humanActionSelect = {
  id: true,
  projectId: true,
  actorType: true,
  slot: true,
  ticketKey: true,
  pullRequestId: true,
  runId: true,
  message: true,
  done: true,
  doneAt: true,
  createdAt: true,
  tried: true,
  failureKind: true,
  questions: stopQuestionsSelect,
  project: { select: { name: true, codeHost: true, codeHostRepo: true } },
} satisfies Prisma.HumanActionSelect;

// A human action as an answer checks it (D159).
export const askedActionSelect = {
  memberId: true,
  done: true,
  projectId: true,
  ticketKey: true,
  questions: { select: { id: true } },
} satisfies Prisma.HumanActionSelect;

// The last questions answered of a ticket, as its resumption reads them.
export const answeredActionSelect = {
  ticketKey: true,
  questions: { select: { question: true, answer: true }, orderBy: { position: 'asc' } },
} satisfies Prisma.HumanActionSelect;

@Injectable()
export class HumanActionMapper {
  constructor(private readonly codeHosts: CodeHostsService) {}

  // What tells an open item from another: its project, its ticket and its message.
  toKey({ projectId, ticketKey, message }: AddHumanActionInput): HumanActionKey {
    return { projectId, ticketKey: ticketKey ?? null, message };
  }

  // The item just opened, announced in the transaction of its write (D158): its member's Runner app
  // is told.
  toOpened(action: HumanActionView, owner: OwnerRef): NewDomainEvent {
    return {
      subjectKey: action.ticketKey,
      tenantId: owner.tenantId,
      event: {
        name: 'HumanActionOpened',
        payload: { humanActionId: action.id, memberId: owner.memberId },
      },
    };
  }

  // The questions a session asks, written with its human action, in its order.
  toQuestionsData(
    questions: readonly PlanQuestionInput[],
  ): Prisma.HumanActionQuestionCreateWithoutHumanActionInput[] {
    return questions.map((question, position) => ({
      position,
      question: question.question,
      recommendation: question.recommendation,
      why: question.why,
      options: {
        create: question.options.map((text, optionPosition) => ({
          position: optionPosition,
          text,
        })),
      },
    }));
  }

  // The view of an item; ticketId is the tracked ticket of its key, which Resume starts again.
  toView(row: HumanActionRow, ticketId: string | null): HumanActionView {
    return {
      id: row.id,
      projectId: row.projectId,
      projectName: row.project.name,
      codeHostRepo: row.project.codeHostRepo,
      actorType: row.actorType,
      slot: row.slot,
      ticketKey: row.ticketKey,
      pullRequestId: row.pullRequestId,
      pullRequestUrl: this.codeHosts.pullRequestUrlOf({
        codeHost: row.project.codeHost,
        repo: row.project.codeHostRepo,
        id: row.pullRequestId,
      }),
      runId: row.runId,
      message: row.message,
      done: row.done,
      doneAt: row.doneAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
      stop: this.toStop(row, ticketId),
    };
  }

  // Why the session stopped or failed; null for an item no stopped session added.
  toStop(row: StopRow, ticketId: string | null): SessionStopView | null {
    const stopped = row.tried !== null || row.failureKind !== null || row.questions.length > 0;
    return stopped
      ? {
          humanActionId: row.id,
          open: !row.done,
          tried: row.tried,
          questions: row.questions.map((question) => this.toQuestion(question)),
          failureKind: row.failureKind,
          fixPage: row.failureKind && FIX_PAGES[row.failureKind],
          ticketId,
        }
      : null;
  }

  toAsked(row: AskedActionRow): AskedHumanAction {
    return {
      ownerId: row.memberId,
      done: row.done,
      projectId: row.projectId,
      ticketKey: row.ticketKey,
      questionIds: row.questions.map((question) => question.id),
    };
  }

  toTicketAnswers(row: AnsweredActionRow): TicketAnswers {
    return {
      ticketKey: row.ticketKey ?? '',
      answers: row.questions.map((question) => ({
        question: question.question,
        answer: question.answer ?? '',
      })),
    };
  }

  private toQuestion(row: StopQuestionRow): StopQuestionView {
    return {
      id: row.id,
      question: row.question,
      recommendation: row.recommendation,
      why: row.why,
      options: row.options.map((option) => option.text),
      answer: row.answer,
      answeredAt: row.answeredAt?.toISOString() ?? null,
    };
  }
}

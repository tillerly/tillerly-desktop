import type {
  UserTicketPatchBody,
  ResumeResult,
  TicketView,
} from '@tillerly/contracts/work/work.types';
import type { AnswerQuestionsBody } from '@tillerly/contracts/work/stops/stops.types';
import { http, searchParams } from '@/lib/http/client';
import type { OpenHumanActionsFilter } from './delivery-filters';
import type { HumanActionView } from '@tillerly/contracts/work/human-actions/human-actions.types';
import type { Page } from '@tillerly/contracts/common/common.types';

const TICKETS_PATH = '/tickets';

const HUMAN_ACTIONS_PATH = '/human-actions';

// Work's calls to the API, one function per endpoint: a ticket read, corrected, resumed or no
// longer tracked; the human actions open, done one page at a time, answered, done and reopened.
export const getTicket = (id: string) => http.get<TicketView>(`${TICKETS_PATH}/${id}`);

// The human actions done, newest first, one page before the cursor given.
export const listDoneHumanActions = (before: string | undefined) =>
  http.get<Page<HumanActionView>>(`${HUMAN_ACTIONS_PATH}${searchParams({ done: true, before })}`);

export const updateTicket = ({ id, body }: { id: string; body: UserTicketPatchBody }) =>
  http.patch<TicketView>(`${TICKETS_PATH}/${id}`, body);

// A resolver session on a ticket that waits for the human, now.
export const resumeTicket = (id: string) => http.post<ResumeResult>(`${TICKETS_PATH}/${id}/resume`);

export const deleteTicket = (id: string) => http.delete<void>(`${TICKETS_PATH}/${id}`);

// The open items, all of them on one page: the to-do list of the human.
export const listOpenHumanActions = (filter: OpenHumanActionsFilter) =>
  http.get<Page<HumanActionView>>(
    `${HUMAN_ACTIONS_PATH}${searchParams({ done: false, actorType: filter.actorType, slot: filter.slot })}`,
  );

// The answers to a stopped session's questions (D159): kept, and its ticket resumed at once.
export const answerHumanAction = ({ id, body }: { id: string; body: AnswerQuestionsBody }) =>
  http.post<ResumeResult>(`${HUMAN_ACTIONS_PATH}/${id}/answers`, body);

export const markHumanActionDone = (id: string) =>
  http.post<HumanActionView>(`${HUMAN_ACTIONS_PATH}/${id}/done`);

export const reopenHumanAction = (id: string) =>
  http.post<HumanActionView>(`${HUMAN_ACTIONS_PATH}/${id}/reopen`);

// Done or open again: the two endpoints of one checkbox.
export const setHumanActionDone = ({ id, done }: { id: string; done: boolean }) =>
  (done ? markHumanActionDone : reopenHumanAction)(id);

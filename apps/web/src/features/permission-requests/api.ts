import type { PermissionAnswer } from '@tillerly/runner/protocol/policies/policies.types';
import { http, searchParams } from '@/lib/http/client';
import type { PermissionRequestView } from '@tillerly/contracts/permission-requests/permission-requests.types';

// The member's requests still waiting for them, oldest first (PO-b2): what the dialog and the
// sidebar's line read.
export const listPendingPermissionRequests = () =>
  http.get<PermissionRequestView[]>(`/permission-requests${searchParams({ status: 'pending' })}`);

// A session's requests, answered or not, as its page shows them: none of a teammate's.
export const listRunPermissionRequests = (runId: string) =>
  http.get<PermissionRequestView[]>(`/permission-requests${searchParams({ runId })}`);

export interface PermissionAnswerInput {
  id: string;
  answer: PermissionAnswer;
}

export const answerPermissionRequest = ({ id, answer }: PermissionAnswerInput) =>
  http.post<PermissionRequestView>(`/permission-requests/${id}/answer`, { answer });

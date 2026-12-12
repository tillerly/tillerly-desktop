import { useQuery } from '@tanstack/react-query';
import { policiesKeys } from '@/features/policies';
import { LIVE_MS } from '@/lib/query/cadences';
import { useWrite } from '@/lib/query/use-write';
import {
  answerPermissionRequest,
  listPendingPermissionRequests,
  listRunPermissionRequests,
} from './api';
import { permissionRequestsKeys } from './keys';

// The Permission requests: those waiting for the member on every page, a session's on its page, and
// an answer — Always also a rule of the member's Policy.
//
// What waits for the member, on every page of the frame: read at the pace of the sessions that ask.
export const usePendingPermissionRequests = () =>
  useQuery({
    queryKey: permissionRequestsKeys.pending,
    queryFn: listPendingPermissionRequests,
    refetchInterval: LIVE_MS,
  });

// A session's requests, on its page: read again while it runs, since it may ask any moment.
export const useRunPermissionRequests = (runId: string, live: boolean) =>
  useQuery({
    queryKey: permissionRequestsKeys.ofRun(runId),
    queryFn: () => listRunPermissionRequests(runId),
    refetchInterval: live ? LIVE_MS : false,
  });

// An answer changes the requests — the pending ones and its session's —, and Always a rule of the
// member's Policy, with what Policies says was refused.
const answerWrites = () => [permissionRequestsKeys.all, policiesKeys.all];

// Refused — answered elsewhere, its session ended —: what waits is read again, so the dialog moves on.
const PENDING_READ_AGAIN = () => [permissionRequestsKeys.pending];

export const useAnswerPermissionRequest = () =>
  useWrite(answerPermissionRequest, answerWrites(), undefined, PENDING_READ_AGAIN);

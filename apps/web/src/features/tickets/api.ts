import type { ResumeResult } from '@tillerly/contracts/work/work.types';
import { http } from '@/lib/http/client';

// The tickets' path of the API, which Work's calls on a ticket read too (features/delivery/api.ts).
export const TICKETS_PATH = '/tickets';

// A resolver session on a planned ticket no resolver holds yet, now (Start now, Start again).
export const implementTicket = ({ planId, ticketId }: { planId: string; ticketId: string }) =>
  http.post<void>(`/plans/${planId}/tickets/${ticketId}/implement`);

// A resolver session on a ticket that waits for the human, now.
export const resumeTicket = (id: string) => http.post<ResumeResult>(`${TICKETS_PATH}/${id}/resume`);

import { implementTicket, resumeTicket } from '@/features/tickets';
import { getRun } from './api';
import { restartOf } from './refused-folders';

// What a session stopped on starts again (D206), as the API tells the session now: the application's dialog
// may have stayed open while its ticket was taken up. Whether something started.
export const restartStopped = async (runId: string): Promise<boolean> => {
  const restart = restartOf(await getRun(runId));
  switch (restart.kind) {
    case 'resume':
      await resumeTicket(restart.ticketId);
      return true;
    case 'start':
      await implementTicket({ planId: restart.planId, ticketId: restart.ticketId });
      return true;
    case 'none':
      return false;
    default: {
      const exhaustive: never = restart;
      return exhaustive;
    }
  }
};

import type { SessionsChoice } from '@tillerly/contracts/runs/pause/pause.types';
import { toast } from 'sonner';
import { errorSentence } from '@/lib/http/error-sentence';
import { useChooseSessions } from './queries';

// A choice of the person's for their sessions, written (D204): a refusal said in a toast, as the menu and
// the button are gone from where it was asked by then.
export const useSessionsChoice = () => {
  const write = useChooseSessions();
  const choose = (sessions: SessionsChoice) =>
    write.mutate({ sessions }, { onError: (error) => toast.error(errorSentence(error)) });
  return { choose, pending: write.isPending };
};

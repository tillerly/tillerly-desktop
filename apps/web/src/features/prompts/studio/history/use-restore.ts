import { toast } from 'sonner';
import { errorSentence } from '@/lib/http/error-sentence';
import { useRestoreVersion } from '../../queries';
import type { StudioState } from '../use-studio';
import { restoredOf } from './history';
import type {
  PromptVersionSummary,
  PromptView,
} from '@tillerly/contracts/custom-prompts/custom-prompts.types';

// Restore, once confirmed (07-PROMPTS.md, Restore): the typing saved first, so that no save of the
// draft is on its way while the API replaces it; then the version's text is the next version and the
// draft, which the editor loads, shown again. A refusal is a toast: the question has closed.
export const useRestore = (prompt: PromptView, studio: StudioState) => {
  const restore = useRestoreVersion();
  return (version: PromptVersionSummary): void =>
    void studio.autosave
      .saveNow()
      .then(() => restore.mutateAsync({ id: prompt.id, number: version.number }))
      .then(async (restored) => {
        await studio.afterRestore();
        toast(restoredOf(restored, version.number));
      })
      .catch((error: unknown) => toast.error(errorSentence(error)));
};

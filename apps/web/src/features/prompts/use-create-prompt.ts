import type { CreatePromptBody } from '@tillerly/contracts/custom-prompts/custom-prompts.types';
import { useNavigate } from 'react-router';
import { promptPath } from '@/lib/pages/paths/prompts';
import { useCreatePrompt } from './queries';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// A prompt created opens at once, chosen in the Library — the Studio's route (07-PROMPTS.md,
// New prompt: "Create opens the Studio on it").
export const useCreateAndOpen = () => {
  const create = useCreatePrompt();
  const navigate = useNavigate();
  const createAndOpen = (body: CreatePromptBody, onCreated?: () => void) =>
    create.mutate(body, {
      onSuccess: (prompt) => {
        onCreated?.();
        void navigate(inShownTenant(promptPath(prompt.actorType, prompt.id)));
      },
    });
  return { create, createAndOpen };
};

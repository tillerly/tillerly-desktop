import type { StackApi } from './stack-api';
import type { PromptLibraryRow } from './support.interface';
import type { PromptAgent } from './support.types';

const AGENTS: readonly PromptAgent[] = ['triage', 'resolver', 'planner', 'publisher'];

// The stack's database outlives a run: every actor back on its Default prompt, and the Resolver's
// open Custom prompts archived, so that its Library starts empty (prompts.spec.ts,
// prompt-studio.spec.ts).
export const startWithNoResolverPrompt = async (api: StackApi): Promise<void> => {
  await Promise.all(AGENTS.map((actorType) => api.write('DELETE', `/prompts/active/${actorType}`)));
  const library = await api.get<PromptLibraryRow>('/prompts');
  const resolver = library.actors.find((actor) => actor.actorType === 'resolver');
  await Promise.all(
    (resolver?.prompts ?? []).map((prompt) => api.write('DELETE', `/prompts/${prompt.id}`)),
  );
};

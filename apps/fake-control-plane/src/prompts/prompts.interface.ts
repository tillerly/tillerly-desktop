import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type {
  ActiveVersionView,
  PromptPart,
  PromptVersionView,
  PromptView,
} from '@tillerly/contracts/custom-prompts/custom-prompts.types';
import type { PromptBlockView } from '@tillerly/contracts/custom-prompts/prompt-blocks/prompt-blocks.types';

// The member's Custom prompts of a tenant in the fake's memory: each prompt, archived or not, its
// versions with their text, the version each actor runs, and the library of blocks — the platform's
// built-in ones and the member's own.
export interface PromptsState {
  prompts: PromptView[];
  versions: Map<string, PromptVersionView[]>;
  actives: Map<ActorType, ActiveVersionView>;
  blocks: PromptBlockView[];
}

// An actor's Default prompt in the example: its Core and Default instructions, the placeholders its
// sessions fill.
export interface ExampleDefault {
  core: string;
  instructions: string;
  placeholders: readonly string[];
}

// A block of the example.
export interface ExampleBlock {
  id: string;
  name: string;
  description: string;
  actors: ActorType[];
  text: string;
}

// A Default prompt's part as a revision names it: its actor, its part, its text.
export interface DefaultPart {
  actorType: ActorType;
  part: PromptPart;
  text: string;
}

// What a new prompt's draft is started with beside its source: the tenant's prompts, and the actor it
// is for.
export interface PromptStartContext {
  state: PromptsState;
  actorType: ActorType;
}

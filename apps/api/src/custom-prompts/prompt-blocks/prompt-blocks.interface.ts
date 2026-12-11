import type { ActorType } from '../../actors/actors.types';

// What the rules of a block read: the actors it is for and its text.
export interface BlockContent {
  actors: readonly ActorType[];
  text: string;
}

// A custom block's fields, as written: a new one, a copy, or one changed.
export interface PromptBlockFields {
  name: string;
  description: string | null;
  actors: ActorType[];
  text: string;
}

// A built-in block's fields, as written.
export interface BuiltinBlockFields {
  name: string;
  description: string;
  actors: ActorType[];
  text: string;
  position: number;
}

// A new built-in block: its id, chosen by the super admin, and its fields; its position null to put
// it last.
export interface NewBuiltinBlock {
  id: string;
  name: string;
  description: string;
  actors: ActorType[];
  text: string;
  position: number | null;
}

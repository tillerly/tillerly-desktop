import {
  isKnown,
  meaningOf,
  placeholdersIn,
  unknownLineOf,
  type KnownPlaceholders,
} from './placeholders';
import type { ActorPromptsView } from '@tillerly/contracts/custom-prompts/custom-prompts.types';

// Preview › Effective prompt (07-PROMPTS.md): its three layers, from the parts the API answers.
//
// A placeholder the Effective prompt names: its meaning, or that its actor never fills it.
export interface PlaceholderLine {
  name: string;
  meaning: string;
  unknown: boolean;
}

const knownOf = (part: ActorPromptsView): KnownPlaceholders => ({
  actors: [part.actorType],
  names: part.placeholders,
});

// The placeholders of the Core instructions, the text and the Policy note, each once, in their order.
export const effectivePlaceholdersOf = (
  part: ActorPromptsView,
  text: string,
): PlaceholderLine[] => {
  const known = knownOf(part);
  return placeholdersIn([part.default.core, text, part.policyNote].join('\n')).map((name) => ({
    name,
    meaning: isKnown(known, name) ? (meaningOf(name) ?? name) : unknownLineOf(known.actors),
    unknown: !isKnown(known, name),
  }));
};

// The member's Policy adds nothing to the actor's prompt: '' from the API, or blank.
export const policyNoteOf = (part: ActorPromptsView): string | null => {
  const note = part.policyNote.trim();
  return note === '' ? null : note;
};

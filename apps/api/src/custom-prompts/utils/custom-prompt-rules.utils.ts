import { Injectable } from '@nestjs/common';
import { ACTOR_NAMES } from '../../actors/actor-definitions.constants';
import { PromptRendererUtils } from '../../runs/utils/prompt-renderer.utils';
import {
  CUSTOM_PROMPT_PLACEHOLDER_PATTERNS,
  CUSTOM_PROMPT_PLACEHOLDERS,
} from '../custom-prompts.constants';
import { DraftChanged, PromptNotFound, UnknownPlaceholders } from '../custom-prompts.errors';
import type { ActorType } from '../../actors/actors.types';

// What refuses a Custom prompt's version: a placeholder its actor's sessions never fill, read with the
// renderer's own regex (PromptRendererUtils.placeholdersOf); and why a draft's save matched nothing.
@Injectable()
export class CustomPromptRulesUtils {
  constructor(private readonly renderer: PromptRendererUtils) {}

  // A save of the draft of an open prompt of the member's that matched nothing found it changed since
  // its editor read it; any other matched no prompt of theirs.
  whyDraftNotSaved(id: string, open: boolean): DraftChanged | PromptNotFound {
    return open ? new DraftChanged(id) : new PromptNotFound(id);
  }

  // The instant a draft read at `read` (ISO) is written at: now, or a millisecond after the read when
  // now is no later — the column keeps milliseconds, and a write within the read's millisecond would
  // leave the instant a second save from the same read expects.
  draftInstantAfter(read: string, now: Date): string {
    return new Date(Math.max(now.getTime(), Date.parse(read) + 1)).toISOString();
  }

  // The refusal naming every placeholder of the text the actor's sessions do not fill; null when
  // they fill them all.
  refusalOf(actorType: ActorType, text: string): UnknownPlaceholders | null {
    const unknown = this.unknownOf(actorType, text);
    return unknown.length > 0 ? new UnknownPlaceholders(ACTOR_NAMES[actorType], unknown) : null;
  }

  // The placeholders of the text, in the order they first appear, that the actor's sessions do not
  // fill: by name (CUSTOM_PROMPT_PLACEHOLDERS) or by pattern (CUSTOM_PROMPT_PLACEHOLDER_PATTERNS).
  unknownOf(actorType: ActorType, text: string): string[] {
    return this.renderer
      .placeholdersOf(text)
      .filter(
        (name) =>
          !CUSTOM_PROMPT_PLACEHOLDERS[actorType].includes(name) &&
          !CUSTOM_PROMPT_PLACEHOLDER_PATTERNS[actorType].some((pattern) => pattern.test(name)),
      );
  }
}

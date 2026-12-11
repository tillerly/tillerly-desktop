import { Injectable } from '@nestjs/common';
import { INSTRUCTIONS_HEADING } from '../custom-prompts.constants';
import type {
  ActivePromptVersionRecord,
  EffectivePrompt,
  EffectivePromptInput,
  PromptParts,
  PromptRevisionRecord,
} from '../custom-prompts.interface';

// The Effective prompt of a session: its actor's Core instructions, then a fixed heading, then the
// instructions — its member's active version, or the Default instructions when none is active.
// The Policy note follows, appended by the run planner (RunPlannerService.planOf).
@Injectable()
export class EffectivePromptUtils {
  compose({ core, instructions }: PromptParts): string {
    return `${core.trimEnd()}\n\n${INSTRUCTIONS_HEADING}\n\n${instructions.trim()}\n`;
  }

  // The Effective prompt a session runs, and what its run records of it.
  effectiveOf({ core, defaultInstructions, version }: EffectivePromptInput): EffectivePrompt {
    return version === null
      ? this.ofDefault(core, defaultInstructions)
      : this.ofVersion(core, version);
  }

  private ofDefault(
    core: PromptRevisionRecord,
    defaultInstructions: PromptRevisionRecord,
  ): EffectivePrompt {
    return {
      text: this.compose({ core: core.text, instructions: defaultInstructions.text }),
      versionId: null,
      coreRevision: core.hash,
      defaultInstructionsRevision: defaultInstructions.hash,
    };
  }

  private ofVersion(
    core: PromptRevisionRecord,
    version: ActivePromptVersionRecord,
  ): EffectivePrompt {
    return {
      text: this.compose({ core: core.text, instructions: version.text }),
      versionId: version.versionId,
      coreRevision: core.hash,
      defaultInstructionsRevision: null,
    };
  }
}

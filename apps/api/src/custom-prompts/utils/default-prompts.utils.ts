import { Inject, Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ACTOR_PROMPTS } from '../../actors/actor-definitions.constants';
import type { ActorType } from '../../actors/actors.types';
import { actorTypeSchema } from '../../actors/actors.validators';
import { API_PATHS } from '../../config/api-paths';
import type { ApiPaths } from '../../config/api-paths.interface';
import { PROMPT_PART_FILES } from '../custom-prompts.constants';
import type { PromptRevisionRecord } from '../custom-prompts.interface';
import type { PromptPart, DefaultPromptView } from '../custom-prompts.types';
import { promptPartSchema } from '../custom-prompts.validators';
import { EffectivePromptUtils } from './effective-prompt.utils';

// The Default prompts are the code's: one folder per actor in apps/api/prompts (its definition's
// prompt), with its Core instructions (core.md) and its Default instructions (instructions.md), read
// at each call, so that an edit counts at the next preparation. Here, below RunsModule, so that the
// run planner (PromptTemplatesService) and the Custom prompts read them alike, and RunsModule may
// import CustomPromptsModule.
@Injectable()
export class DefaultPromptsUtils {
  constructor(
    @Inject(API_PATHS) private readonly paths: ApiPaths,
    private readonly effective: EffectivePromptUtils,
  ) {}

  // The actor's Core instructions: <actor>/core.md.
  coreOf(actorType: ActorType): string {
    return this.partOf(actorType, 'core');
  }

  // The actor's Default instructions: <actor>/instructions.md.
  instructionsOf(actorType: ActorType): string {
    return this.partOf(actorType, 'instructions');
  }

  // The actor's Default prompt as a session runs it: its Core instructions, then its Default
  // instructions (EffectivePromptUtils.compose).
  promptOf(actorType: ActorType): string {
    return this.effective.compose({
      core: this.coreOf(actorType),
      instructions: this.instructionsOf(actorType),
    });
  }

  // The revision of a text: the sha256 of the text as read, in hexadecimal — what
  // prompt_revisions_hash_of_text checks.
  revisionOf(text: string): string {
    return createHash('sha256').update(text, 'utf8').digest('hex');
  }

  // Every part of every actor's Default prompt as the files hold it now, with its revision.
  revisions(): PromptRevisionRecord[] {
    return actorTypeSchema.options.flatMap((actorType) =>
      promptPartSchema.options.map((part) => this.revisionOfPart(actorType, part)),
    );
  }

  // The actor's Default instructions as the file holds them now, with their revision: what a Custom
  // prompt made from the default starts from, and remembers, and what a session with no active
  // version runs.
  instructionsRevisionOf(actorType: ActorType): PromptRevisionRecord {
    return this.revisionOfPart(actorType, 'instructions');
  }

  // The actor's Core instructions as the file holds them now, with their revision: what every
  // session runs, and its run records.
  coreRevisionOf(actorType: ActorType): PromptRevisionRecord {
    return this.revisionOfPart(actorType, 'core');
  }

  // The actor's Default prompt as the library shows it: each part, and its revision.
  defaultOf(actorType: ActorType): DefaultPromptView {
    const core = this.revisionOfPart(actorType, 'core');
    const instructions = this.revisionOfPart(actorType, 'instructions');
    return {
      core: core.text,
      instructions: instructions.text,
      coreRevision: core.hash,
      instructionsRevision: instructions.hash,
    };
  }

  private revisionOfPart(actorType: ActorType, part: PromptPart): PromptRevisionRecord {
    const text = this.partOf(actorType, part);
    return { hash: this.revisionOf(text), actorType, part, text };
  }

  private partOf(actorType: ActorType, part: PromptPart): string {
    return readFileSync(
      join(this.paths.promptsDir, ACTOR_PROMPTS[actorType], PROMPT_PART_FILES[part]),
      'utf8',
    );
  }
}

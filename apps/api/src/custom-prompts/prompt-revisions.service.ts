import { Injectable } from '@nestjs/common';
import { assertFound } from '../common/assert';
import { PromptRevisionNotFound } from './custom-prompts.errors';
import { PromptRevisionRepository } from './prompt-revision.repository';
import { DefaultPromptsUtils } from './utils/default-prompts.utils';
import type { PromptRevisionView } from './custom-prompts.types';

// The revisions of the Default prompts: at every start, each part of each actor's Default prompt as
// its file holds it is recorded by its hash, unless it is already (BootstrapService). A part edited
// adds one row; its earlier texts stay readable by their hash.
@Injectable()
export class PromptRevisionsService {
  constructor(
    private readonly revisions: PromptRevisionRepository,
    private readonly defaults: DefaultPromptsUtils,
  ) {}

  // How many revisions were new.
  recordDefaults(): Promise<number> {
    return this.revisions.record(this.defaults.revisions());
  }

  // A revision's text, as a Custom prompt made from the default, or a run, remembers it.
  async revision(hash: string): Promise<PromptRevisionView> {
    return assertFound(await this.revisions.find(hash), () => new PromptRevisionNotFound(hash));
  }
}

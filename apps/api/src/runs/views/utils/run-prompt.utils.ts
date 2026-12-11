import { Injectable } from '@nestjs/common';
import type { RunPromptFacts, RunPromptVersionRef } from '../views.interface';
import type { RunPromptView, RunDefaultPromptView } from '../views.types';

// What a run's page says of the prompt it ran: the version of its owner's Custom prompt it
// recorded; else a first-version Custom prompt, for a run started before versions; else its actor's
// Default prompt, with the revisions it recorded — none for a run not started, or one with none.
@Injectable()
export class RunPromptUtils {
  viewOf(facts: RunPromptFacts): RunPromptView {
    return facts.version === null
      ? this.unversionedOf(facts)
      : this.versionOf(facts.version, facts);
  }

  private versionOf(version: RunPromptVersionRef, facts: RunPromptFacts): RunPromptView {
    return {
      kind: 'version',
      promptId: version.promptId,
      name: version.name,
      number: version.number,
      coreRevision: facts.coreRevision,
    };
  }

  private unversionedOf(facts: RunPromptFacts): RunPromptView {
    return facts.firstVersion ? { kind: 'firstVersion' } : this.defaultOf(facts);
  }

  private defaultOf(facts: RunPromptFacts): RunDefaultPromptView {
    return {
      kind: 'default',
      coreRevision: facts.coreRevision,
      instructionsRevision: facts.instructionsRevision,
    };
  }
}

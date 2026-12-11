import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ActorType } from '../../actors/actors.types';
import { connectorRoleSchema } from '../../connectors/integrations/integrations.validators';
import { NO_GUIDE } from './planning.constants';
import { GUIDE_VARIABLES } from '../../custom-prompts/custom-prompts.constants';
import type { GuideVariables, RoleGuides } from './planning.types';
import { API_PATHS } from '../../config/api-paths';
import type { ApiPaths } from '../../config/api-paths.interface';
import { assertFound } from '../../common/assert';
import { IntegrationsUtils } from '../../connectors/integrations/utils/integrations.utils';
import { GuideMissing } from '../runs.errors';
import type { EffectivePrompt } from '../../custom-prompts/custom-prompts.interface';
import { CustomPromptsService } from '../../custom-prompts/custom-prompts.service';
import { DefaultPromptsUtils } from '../../custom-prompts/utils/default-prompts.utils';
import { EffectivePromptUtils } from '../../custom-prompts/utils/effective-prompt.utils';
import type { OwnerRef } from '../../tenancy/tenancy.interface';

// The prompts are the code's: one folder per actor in apps/api/prompts (its definition's
// prompt), its Core instructions and its Default instructions, read by DefaultPromptsUtils and
// composed into the Effective prompt — the member's active version in place of the Default
// instructions; and one guide per integration in its provider's prompts/, which tells the
// agent how to use the connector of a role. Both are read at each session, so that an edit counts at
// once; the guides are checked when the API starts. A member's Custom prompt of the first
// version is no longer read: it holds the whole protocol, now the Core instructions', which would
// come twice.
@Injectable()
export class PromptTemplatesService implements OnModuleInit {
  constructor(
    @Inject(API_PATHS) private readonly paths: ApiPaths,
    private readonly integrations: IntegrationsUtils,
    private readonly defaults: DefaultPromptsUtils,
    private readonly effective: EffectivePromptUtils,
    private readonly customPrompts: CustomPromptsService,
  ) {}

  // Every integration's guide is in the providers' prompts: a guide moved or renamed stops the API's
  // start, naming it, rather than the first session that reads it.
  onModuleInit(): void {
    this.integrations
      .guides()
      .forEach((file) => assertFound(this.pathOf(file), () => new GuideMissing(file)));
  }

  // The actor's Default prompt: its Core instructions, `## Instructions`, its Default instructions.
  promptOf(actorType: ActorType): string {
    return this.defaults.promptOf(actorType);
  }

  // The Effective prompt of a session of the owner, read at the preparation that starts it: its
  // actor's Core instructions, then the owner's active version of the actor, or the Default
  // instructions when none is active; and the revisions it ran.
  async templateOf(owner: OwnerRef, actorType: ActorType): Promise<EffectivePrompt> {
    return this.effective.effectiveOf({
      core: this.defaults.coreRevisionOf(actorType),
      defaultInstructions: this.defaults.instructionsRevisionOf(actorType),
      version: await this.customPrompts.activeVersionOf(owner, actorType),
    });
  }

  // The guides of a session's roles, as the variables of its prompt; a role it reaches through no
  // integration reads what it must do without (NO_GUIDE).
  guideVariablesOf(guides: RoleGuides): GuideVariables {
    return Object.fromEntries(
      connectorRoleSchema.options.map((role) => [
        GUIDE_VARIABLES[role],
        guides[role].map((name) => this.guideOf(name)).join('\n\n') || NO_GUIDE[role],
      ]),
    );
  }

  private guideOf(file: string): string {
    return readFileSync(join(this.paths.providersDir, file), 'utf8').trim();
  }

  // The path of a guide, when the providers' prompts hold it.
  private pathOf(file: string): string | null {
    const path = join(this.paths.providersDir, file);
    return existsSync(path) ? path : null;
  }
}

import { beforeEach, describe, expect, test } from 'vitest';
import type { ActorType } from '../../src/actors/actors.types';
import { actorTypeSchema } from '../../src/actors/actors.validators';
import type { ActivePromptVersionRecord } from '../../src/custom-prompts/custom-prompts.interface';
import type { CustomPromptsService } from '../../src/custom-prompts/custom-prompts.service';
import type { OwnerRef } from '../../src/tenancy/tenancy.interface';
import { OWNER } from '../tenancy/owner-fixtures';
import { loadApiPaths } from '../../src/config/api-paths';
import { IntegrationsUtils } from '../../src/connectors/integrations/utils/integrations.utils';
import { DefaultPromptsUtils } from '../../src/custom-prompts/utils/default-prompts.utils';
import { EffectivePromptUtils } from '../../src/custom-prompts/utils/effective-prompt.utils';
import { PromptTemplatesService } from '../../src/runs/planning/prompt-templates.service';
import { GuideMissing } from '../../src/runs/runs.errors';
import { INTEGRATIONS } from '../connectors/catalogue-fixtures';

// `PromptTemplatesService`: every integration's guide checked when the API starts — the plug-ins'
// all there, a guide moved stopping the start and named —; and a session's template, its owner's
// active version else its actor's Default prompt — for each of the four actors with none active,
// its core, `## Instructions`, its Default instructions and both revisions, asked for the run's
// owner and actor; with one, the version after the core; a Resolver version leaving a Planner
// session on its default.

const effective = new EffectivePromptUtils();
const defaults = new DefaultPromptsUtils(loadApiPaths(), effective);

// Whose active version of which actor the templates asked for, in order.
let askedFor: { owner: OwnerRef; actorType: ActorType }[] = [];

// The member's active versions, as CustomPromptsService.activeVersionOf answers them: none unless
// a test activates one.
let active: Partial<Record<ActorType, ActivePromptVersionRecord>> = {};

beforeEach(() => {
  askedFor = [];
  active = {};
});

const customPrompts = {
  activeVersionOf: (owner: OwnerRef, actorType: ActorType) => {
    askedFor.push({ owner, actorType });
    return Promise.resolve(active[actorType] ?? null);
  },
} as unknown as CustomPromptsService;

// The templates over the plug-ins' integrations, one of them declaring a guide of its own.
const templatesWith = (guide: string | null) =>
  new PromptTemplatesService(
    loadApiPaths(),
    new IntegrationsUtils(
      INTEGRATIONS.map((integration, index) =>
        index === 0 && guide !== null ? { ...integration, guide } : integration,
      ),
    ),
    defaults,
    effective,
    customPrompts,
  );

describe('PromptTemplatesService: the guides checked when the API starts', () => {
  test("Given the plug-ins' integrations, when the API starts, then every guide is in the providers' prompts", () => {
    expect(() => templatesWith(null).onModuleInit()).not.toThrow();
  });

  test('Given an integration whose guide was moved, when the API starts, then it does not, naming the guide', () => {
    expect(() => templatesWith('atlassian/prompts/moved.md').onModuleInit()).toThrow(
      new GuideMissing('atlassian/prompts/moved.md'),
    );
  });
});

describe('PromptTemplatesService.templateOf: a session runs its owner’s active version, else its actor’s Default prompt', () => {
  test.each(actorTypeSchema.options)(
    'Given a %s session whose owner has no active version, when its template is read, then it is the core, `## Instructions` and the Default instructions, with the revisions of both parts and no version',
    async (actorType) => {
      const template = await templatesWith(null).templateOf(OWNER, actorType);

      expect(template).toEqual({
        text: defaults.promptOf(actorType),
        versionId: null,
        coreRevision: defaults.revisionOf(defaults.coreOf(actorType)),
        defaultInstructionsRevision: defaults.revisionOf(defaults.instructionsOf(actorType)),
      });
      expect(template.text).toBe(
        `${defaults.coreOf(actorType).trimEnd()}\n\n## Instructions\n\n${defaults.instructionsOf(actorType).trim()}\n`,
      );
      expect(askedFor).toEqual([{ owner: OWNER, actorType }]);
    },
  );

  test.each(actorTypeSchema.options)(
    'Given a %s session whose owner activated a version, when its template is read, then the version replaces the Default instructions after the core, and it records the version and the core’s revision',
    async (actorType) => {
      active = { [actorType]: { versionId: 'version-3', text: '  Work my way.\n' } };

      const template = await templatesWith(null).templateOf(OWNER, actorType);

      expect(template).toEqual({
        text: `${defaults.coreOf(actorType).trimEnd()}\n\n## Instructions\n\nWork my way.\n`,
        versionId: 'version-3',
        coreRevision: defaults.revisionOf(defaults.coreOf(actorType)),
        defaultInstructionsRevision: null,
      });
      expect(template.text).not.toContain(defaults.instructionsOf(actorType).trim());
    },
  );

  test('Given a version active for the Resolver only, when a Planner session’s template is read, then it runs the Planner’s Default instructions', async () => {
    active = { resolver: { versionId: 'version-3', text: 'Resolve my way.' } };

    const template = await templatesWith(null).templateOf(OWNER, 'planner');

    expect(template.versionId).toBeNull();
    expect(template.text).toBe(defaults.promptOf('planner'));
  });
});

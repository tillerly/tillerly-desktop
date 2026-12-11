import type { RowsUtils } from '../common/utils/rows.utils';
import { createHash } from 'node:crypto';
import { DAY_MS } from '@tillerly/contracts/common/common.constants';
import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type {
  ActiveVersionView,
  ActorPromptsView,
  PromptLibraryView,
  PromptRevisionView,
  PromptVersionSummary,
  PromptVersionView,
  PromptView,
} from '@tillerly/contracts/custom-prompts/custom-prompts.types';
import type {
  CreatePromptBlockBody,
  PromptBlockView,
  UpdatePromptBlockBody,
} from '@tillerly/contracts/custom-prompts/prompt-blocks/prompt-blocks.types';
import type { TenantKind } from '@tillerly/contracts/tenants/tenants.types';
import type { AcmeWorld } from '../world/acme-world';
import type { TenantSeed } from '../world/world.interface';
import {
  ACME_BLOCK,
  BUILTIN_BLOCKS,
  COPY_SUFFIX,
  DEFAULTS_SEEN_DAYS_AGO,
  EXAMPLE_DEFAULTS,
  EXAMPLE_PROMPT,
  LIBRARY_ORDER,
} from './prompts.constants';
import type { DefaultPart, ExampleBlock, PromptsState } from './prompts.interface';
import type { NewPrompt, PromptParts } from './prompts.types';

// The views of the Custom prompts and the blocks, every field written: the library, a prompt and
// its versions, a revision of a Default prompt's part, a block.
export class PromptsBuilders {
  // The example by the kind of the tenant: Acme's Custom prompt of the resolver, active, and its
  // own block; nothing of the person's own in their own tenant but the built-in blocks.
  private readonly examples: Record<TenantKind, () => PromptsState> = {
    organization: () => {
      const version = this.version({
        id: EXAMPLE_PROMPT.versionId,
        number: 1,
        description: EXAMPLE_PROMPT.description,
        createdAt: this.world.isoAgo(EXAMPLE_PROMPT.daysAgo * DAY_MS),
        text: EXAMPLE_PROMPT.text,
      });
      return {
        prompts: [this.examplePrompt(version)],
        versions: new Map([[EXAMPLE_PROMPT.id, [version]]]),
        actives: new Map([
          [EXAMPLE_PROMPT.actorType, this.active(EXAMPLE_PROMPT.id, EXAMPLE_PROMPT.name, version)],
        ]),
        blocks: this.builtinBlocks().concat(this.block(ACME_BLOCK, 'custom')),
      };
    },
    personal: () => ({
      prompts: [],
      versions: new Map(),
      actives: new Map(),
      blocks: this.builtinBlocks(),
    }),
  };

  constructor(
    private readonly world: AcmeWorld,
    private readonly rows: RowsUtils,
  ) {}

  stateOf(seed: TenantSeed): PromptsState {
    return this.examples[seed.tenant.kind]();
  }

  // GET /api/tenants/:tenantId/prompts: each actor's Default prompt, its open Custom prompts and
  // its active one.
  library(state: PromptsState): PromptLibraryView {
    return { actors: LIBRARY_ORDER.map((actorType) => this.actorPrompts(actorType, state)) };
  }

  // A Default prompt's part by its revision's hash, or none.
  revisionOf(hash: string): PromptRevisionView | undefined {
    const part = this.defaultParts().find((candidate) => this.hashOf(candidate.text) === hash);
    return part === undefined
      ? undefined
      : {
          actorType: part.actorType,
          part: part.part,
          text: part.text,
          firstSeenAt: this.world.isoAgo(DEFAULTS_SEEN_DAYS_AGO * DAY_MS),
        };
  }

  // The revision of an actor's Default instructions: what a prompt made from them remembers.
  instructionsRevisionOf(actorType: ActorType): string {
    return this.hashOf(EXAMPLE_DEFAULTS[actorType].instructions);
  }

  defaultInstructionsOf(actorType: ActorType): string {
    return EXAMPLE_DEFAULTS[actorType].instructions;
  }

  // A new Custom prompt: its draft the text it starts from, no version yet.
  created(facts: NewPrompt): PromptView {
    return {
      id: facts.id,
      actorType: facts.actorType,
      name: facts.name,
      originRevision: facts.originRevision,
      fromFirstVersion: false,
      archived: false,
      draft: facts.draft,
      versions: [],
    };
  }

  // The prompt with the parts that differ: its name, whether it is archived, its draft, its
  // versions.
  rebuilt(prompt: PromptView, parts: PromptParts): PromptView {
    return {
      id: prompt.id,
      actorType: prompt.actorType,
      name: parts.name,
      originRevision: prompt.originRevision,
      fromFirstVersion: prompt.fromFirstVersion,
      archived: parts.archived,
      draft: parts.draft,
      versions: parts.versions,
    };
  }

  version(version: PromptVersionView): PromptVersionView {
    return {
      id: version.id,
      number: version.number,
      description: version.description,
      createdAt: version.createdAt,
      text: version.text,
    };
  }

  // A block of the example, built-in or the member's.
  block(block: ExampleBlock, origin: PromptBlockView['origin']): PromptBlockView {
    return {
      id: block.id,
      origin,
      name: block.name,
      description: block.description,
      actors: block.actors,
      text: block.text,
    };
  }

  createdBlock(id: string, body: CreatePromptBlockBody): PromptBlockView {
    return {
      id,
      origin: 'custom',
      name: body.name,
      description: body.description ?? null,
      actors: body.actors,
      text: body.text,
    };
  }

  // A copy of a block, the member's own.
  copied(id: string, block: PromptBlockView): PromptBlockView {
    return {
      id,
      origin: 'custom',
      name: `${block.name}${COPY_SUFFIX}`,
      description: block.description,
      actors: block.actors,
      text: block.text,
    };
  }

  // PATCH /api/tenants/:tenantId/prompt-blocks/:id: each field given replaces its own; a
  // description cleared with null.
  updatedBlock(block: PromptBlockView, body: UpdatePromptBlockBody): PromptBlockView {
    return {
      id: block.id,
      origin: block.origin,
      name: body.name ?? block.name,
      description: this.rows.patched(body.description, block.description),
      actors: body.actors ?? block.actors,
      text: body.text ?? block.text,
    };
  }

  private actorPrompts(actorType: ActorType, state: PromptsState): ActorPromptsView {
    const defaults = EXAMPLE_DEFAULTS[actorType];
    return {
      actorType,
      default: {
        core: defaults.core,
        instructions: defaults.instructions,
        coreRevision: this.hashOf(defaults.core),
        instructionsRevision: this.hashOf(defaults.instructions),
      },
      prompts: state.prompts
        .filter((prompt) => prompt.actorType === actorType && !prompt.archived)
        .map((prompt) => ({
          id: prompt.id,
          name: prompt.name,
          latestVersion: prompt.versions.at(-1)?.number ?? null,
          draftUpdatedAt: prompt.draft.updatedAt,
          fromFirstVersion: prompt.fromFirstVersion,
        })),
      active: state.actives.get(actorType) ?? null,
      placeholders: Array.from(defaults.placeholders),
      policyNote: '',
    };
  }

  private examplePrompt(version: PromptVersionView): PromptView {
    return {
      id: EXAMPLE_PROMPT.id,
      actorType: EXAMPLE_PROMPT.actorType,
      name: EXAMPLE_PROMPT.name,
      originRevision: this.instructionsRevisionOf(EXAMPLE_PROMPT.actorType),
      fromFirstVersion: false,
      archived: false,
      draft: { text: version.text, updatedAt: version.createdAt },
      versions: [this.versionSummary(version)],
    };
  }

  // The version an actor's sessions run (an actor's active version): its prompt and its number.
  active(promptId: string, name: string, version: PromptVersionSummary): ActiveVersionView {
    return { promptId, versionId: version.id, number: version.number, name };
  }

  // A version as a prompt lists it: no text.
  versionSummary(version: PromptVersionView): PromptVersionSummary {
    return {
      id: version.id,
      number: version.number,
      description: version.description,
      createdAt: version.createdAt,
    };
  }

  private builtinBlocks(): PromptBlockView[] {
    return BUILTIN_BLOCKS.map((block) => this.block(block, 'builtin'));
  }

  private defaultParts(): DefaultPart[] {
    return LIBRARY_ORDER.flatMap((actorType) => [
      { actorType, part: 'core' as const, text: EXAMPLE_DEFAULTS[actorType].core },
      { actorType, part: 'instructions' as const, text: EXAMPLE_DEFAULTS[actorType].instructions },
    ]);
  }

  // A revision's hash: sha256 of its text in hexadecimal (revisionHashParamSchema).
  private hashOf(text: string): string {
    return createHash('sha256').update(text).digest('hex');
  }
}

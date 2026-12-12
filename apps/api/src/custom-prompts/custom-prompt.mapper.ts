import { Injectable } from '@nestjs/common';
import { actorTypeSchema } from '../actors/actors.validators';
import type { ActorType } from '../actors/actors.types';
import type { Prisma } from '../generated/prisma/client';
import type { OwnerRef } from '../tenancy/tenancy.interface';
import { CUSTOM_PROMPT_PLACEHOLDERS } from './custom-prompts.constants';
import type {
  ActivePromptVersionRecord,
  ActiveVersionRecord,
  DraftWrite,
  NewCustomPrompt,
  NewPromptVersion,
  PromptDraftState,
  PromptLibraryFacts,
  PromptSummaryRecord,
  PromptText,
} from './custom-prompts.interface';
import type {
  ActiveTextRow,
  ActiveVersionRow,
  DraftSavedRow,
  DraftTextRow,
  PromptSummaryRow,
  PromptVersionRow,
  PromptVersionSummaryRow,
  PromptViewRow,
  VersionTextRow,
} from './prisma/prisma-custom-prompt.types';
import type {
  ActorPromptsView,
  DefaultPromptView,
  DraftSavedView,
  PromptLibraryView,
  PromptVersionSummary,
  PromptVersionView,
  PromptView,
} from './custom-prompts.types';

// The Custom prompts' mapper: the selects their repository reads with, and the rows of
// custom_prompts, prompt_drafts, prompt_versions and active_prompt_versions reshaped into what the
// member reads of their prompts, drafts, versions and active ones; and what a write sends.
//
// A version as a prompt lists it.
export const promptVersionSummarySelect = {
  id: true,
  number: true,
  description: true,
  createdAt: true,
} satisfies Prisma.PromptVersionSelect;

// A version with its text.
export const promptVersionSelect = {
  id: true,
  number: true,
  description: true,
  createdAt: true,
  text: true,
} satisfies Prisma.PromptVersionSelect;

// A prompt of the library, read from its draft's side: a prompt is created with its draft, in one
// statement, so every prompt has one.
export const promptSummarySelect = {
  updatedAt: true,
  prompt: {
    select: {
      id: true,
      actorType: true,
      name: true,
      fromFirstVersion: true,
      versions: { select: { number: true }, orderBy: { number: 'desc' }, take: 1 },
    },
  },
} satisfies Prisma.PromptDraftSelect;

// An active version, with what the library shows of it.
export const activeVersionSelect = {
  actorType: true,
  versionId: true,
  version: { select: { number: true, promptId: true, prompt: { select: { name: true } } } },
} satisfies Prisma.ActivePromptVersionSelect;

// A whole prompt, from its draft's side, with its versions oldest first.
export const promptViewSelect = {
  text: true,
  updatedAt: true,
  prompt: {
    select: {
      id: true,
      actorType: true,
      name: true,
      originRevision: true,
      fromFirstVersion: true,
      archivedAt: true,
      versions: { select: promptVersionSummarySelect, orderBy: { number: 'asc' } },
    },
  },
} satisfies Prisma.PromptDraftSelect;

// A draft's text and instant, with its prompt's actor: what a version is saved from, and what a
// restore writes after.
export const draftTextSelect = {
  text: true,
  updatedAt: true,
  prompt: { select: { actorType: true } },
} satisfies Prisma.PromptDraftSelect;

// A version's text, with its actor: what a restore, or a new prompt, starts from.
export const versionTextSelect = {
  actorType: true,
  text: true,
} satisfies Prisma.PromptVersionSelect;

export const draftSavedSelect = { updatedAt: true } satisfies Prisma.PromptDraftSelect;

// The text of the version a member's sessions of an actor run.
export const activeTextSelect = {
  versionId: true,
  version: { select: { text: true } },
} satisfies Prisma.ActivePromptVersionSelect;

// The rows of custom_prompts, prompt_drafts, prompt_versions and active_prompt_versions ↔ the Custom
// prompts their member reads. It decides nothing: it reshapes.
@Injectable()
export class CustomPromptMapper {
  toSummaryRecord(row: PromptSummaryRow): PromptSummaryRecord {
    return {
      actorType: this.actorOf(row.prompt.actorType),
      summary: {
        id: row.prompt.id,
        name: row.prompt.name,
        latestVersion: row.prompt.versions.at(0)?.number ?? null,
        draftUpdatedAt: row.updatedAt.toISOString(),
        fromFirstVersion: row.prompt.fromFirstVersion,
      },
    };
  }

  toActiveRecord(row: ActiveVersionRow): ActiveVersionRecord {
    return {
      actorType: this.actorOf(row.actorType),
      active: {
        promptId: row.version.promptId,
        versionId: row.versionId,
        number: row.version.number,
        name: row.version.prompt.name,
      },
    };
  }

  toView(row: PromptViewRow): PromptView {
    return {
      id: row.prompt.id,
      actorType: this.actorOf(row.prompt.actorType),
      name: row.prompt.name,
      originRevision: row.prompt.originRevision,
      fromFirstVersion: row.prompt.fromFirstVersion,
      archived: row.prompt.archivedAt !== null,
      draft: { text: row.text, updatedAt: row.updatedAt.toISOString() },
      versions: row.prompt.versions.map((version) => this.toVersionSummary(version)),
    };
  }

  toVersionSummary(row: PromptVersionSummaryRow): PromptVersionSummary {
    return {
      id: row.id,
      number: row.number,
      description: row.description,
      createdAt: row.createdAt.toISOString(),
    };
  }

  toVersion(row: PromptVersionRow): PromptVersionView {
    return {
      id: row.id,
      number: row.number,
      description: row.description,
      createdAt: row.createdAt.toISOString(),
      text: row.text,
    };
  }

  toDraftState(row: DraftTextRow): PromptDraftState {
    return {
      actorType: this.actorOf(row.prompt.actorType),
      text: row.text,
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  // A draft's write: its text, and its instant stated, never left to the clock of @updatedAt.
  toDraftData(write: DraftWrite): Prisma.PromptDraftUpdateManyMutationInput {
    return { text: write.text, updatedAt: new Date(write.updatedAt) };
  }

  toVersionText(row: VersionTextRow): PromptText {
    return { actorType: this.actorOf(row.actorType), text: row.text };
  }

  toDraftSaved(row: DraftSavedRow): DraftSavedView {
    return { updatedAt: row.updatedAt.toISOString() };
  }

  toActiveText(row: ActiveTextRow): ActivePromptVersionRecord {
    return { versionId: row.versionId, text: row.version.text };
  }

  // GET /api/prompts: every actor's, in the order of actorTypeSchema, each with its Default prompt and
  // what the member's Policy adds after its prompt.
  toLibraryView(
    facts: PromptLibraryFacts,
    defaultOf: (actorType: ActorType) => DefaultPromptView,
    policyNoteOf: (actorType: ActorType) => string,
  ): PromptLibraryView {
    const active = new Map(facts.active.map((record) => [record.actorType, record.active]));
    return {
      actors: actorTypeSchema.options.map((actorType): ActorPromptsView => ({
        actorType,
        default: defaultOf(actorType),
        prompts: facts.prompts
          .filter((record) => record.actorType === actorType)
          .map((record) => record.summary),
        active: active.get(actorType) ?? null,
        placeholders: CUSTOM_PROMPT_PLACEHOLDERS[actorType],
        policyNote: policyNoteOf(actorType),
      })),
    };
  }

  // A new prompt, with its draft, in one statement.
  toCreateData(
    { tenantId, memberId }: OwnerRef,
    prompt: NewCustomPrompt,
  ): Prisma.CustomPromptUncheckedCreateInput {
    return {
      tenantId,
      memberId,
      actorType: prompt.actorType,
      name: prompt.name,
      originRevision: prompt.originRevision,
      draft: { create: { tenantId, text: prompt.text } },
    };
  }

  // A version, its member and its actor copied from its prompt (the composite foreign key).
  toVersionData(
    { tenantId, memberId }: OwnerRef,
    version: NewPromptVersion,
    number: number,
  ): Prisma.PromptVersionUncheckedCreateInput {
    return {
      tenantId,
      memberId,
      promptId: version.promptId,
      actorType: version.actorType,
      number,
      text: version.text,
      description: version.description,
    };
  }

  // The database's enum, narrowed to the contract's.
  private actorOf(actorType: string): ActorType {
    return actorTypeSchema.parse(actorType);
  }
}

import { Injectable } from '@nestjs/common';
import type { ActorType } from '../actors/actors.types';
import { assertAffected, assertFound, assertFoundOr, assertNoRefusal } from '../common/assert';
import { PolicyQueriesService } from '../policies/policy-queries.service';
import { PolicyPromptUtils } from '../policies/utils/policy-prompt.utils';
import { Transactions } from '../prisma/transactions';
import type { OwnerRef } from '../tenancy/tenancy.interface';
import { CustomPromptMapper } from './custom-prompt.mapper';
import { CustomPromptRepository } from './custom-prompt.repository';
import { PromptIsActive, PromptNotFound, VersionNotFound } from './custom-prompts.errors';
import type {
  ActivePromptVersionRecord,
  PromptStart,
  PromptText,
} from './custom-prompts.interface';
import type {
  CreatePromptBody,
  PromptSource,
  SaveDraftBody,
  DraftSavedView,
  PromptLibraryView,
  PromptVersionView,
  PromptView,
} from './custom-prompts.types';
import { PromptRevisionRepository } from './prompt-revision.repository';
import { CustomPromptRulesUtils } from './utils/custom-prompt-rules.utils';
import { DefaultPromptsUtils } from './utils/default-prompts.utils';

// What a blank prompt's draft starts from.
const BLANK_START: PromptStart = { text: '', originRevision: null };

// A member's Custom prompts, all four actors' — theirs alone to read and change. A prompt has one
// draft, autosaved and never run, and its versions, made from the draft and never changed; one of the
// member's versions of an actor may be active, and none is the Default prompt. A version is refused
// when it names a placeholder its actor's sessions never fill (CustomPromptRulesUtils). An archived
// prompt changes no more, and its versions stay readable.
@Injectable()
export class CustomPromptsService {
  constructor(
    private readonly prompts: CustomPromptRepository,
    private readonly revisions: PromptRevisionRepository,
    private readonly mapper: CustomPromptMapper,
    private readonly defaults: DefaultPromptsUtils,
    private readonly rules: CustomPromptRulesUtils,
    private readonly transactions: Transactions,
    private readonly policies: PolicyQueriesService,
    private readonly policyPrompt: PolicyPromptUtils,
  ) {}

  // Each actor's Default prompt, the member's open prompts of it, its active version, and what the
  // member's Policy adds after its sessions' prompt.
  async library(owner: OwnerRef): Promise<PromptLibraryView> {
    const [facts, notes] = await Promise.all([
      this.prompts.library(owner),
      this.policyNotesOf(owner),
    ]);
    return this.mapper.toLibraryView(
      facts,
      (actorType) => this.defaults.defaultOf(actorType),
      (actorType) => notes[actorType],
    );
  }

  async view(owner: OwnerRef, id: string): Promise<PromptView> {
    return assertFound(await this.prompts.find(owner, id), () => new PromptNotFound(id));
  }

  // A prompt whose draft starts from its source; from the default, it remembers the revision.
  async create(owner: OwnerRef, body: CreatePromptBody): Promise<PromptView> {
    const start = await this.startOf(owner, body.actorType, body.from);
    const id = await this.prompts.create(owner, {
      actorType: body.actorType,
      name: body.name,
      text: start.text,
      originRevision: start.originRevision,
    });
    return this.view(owner, id);
  }

  async rename(owner: OwnerRef, id: string, name: string): Promise<PromptView> {
    assertAffected(await this.prompts.rename(owner, id, name), () => new PromptNotFound(id));
    return this.view(owner, id);
  }

  // The draft written only if nobody changed it since its editor read it, at an instant after it.
  async saveDraft(owner: OwnerRef, id: string, body: SaveDraftBody): Promise<DraftSavedView> {
    return assertFoundOr(
      await this.prompts.saveDraft(owner, {
        promptId: id,
        write: {
          text: body.text,
          updatedAt: this.rules.draftInstantAfter(body.expectedUpdatedAt, new Date()),
        },
        expectedUpdatedAt: body.expectedUpdatedAt,
      }),
      async () => this.rules.whyDraftNotSaved(id, await this.prompts.isOpen(owner, id)),
    );
  }

  // The draft's text as the prompt's next version.
  saveVersion(owner: OwnerRef, id: string, description: string | null): Promise<PromptVersionView> {
    return this.transactions.run(async () => {
      const draft = assertFound(
        await this.prompts.draftOf(owner, id),
        () => new PromptNotFound(id),
      );
      return this.addVersion(owner, id, draft, description);
    });
  }

  // An earlier version's text as the prompt's next version, and its draft — at an instant after the
  // draft's, so that an editor open on it is refused its next save: the versions after it stay.
  restore(owner: OwnerRef, id: string, number: number): Promise<PromptVersionView> {
    return this.transactions.run(async () => {
      const restored = assertFound(
        await this.prompts.versionTextOf(owner, id, number),
        () => new VersionNotFound(`${number}`),
      );
      const draft = assertFound(
        await this.prompts.draftOf(owner, id),
        () => new PromptNotFound(id),
      );
      const version = await this.addVersion(owner, id, restored, null);
      await this.prompts.setDraft(owner, id, {
        text: restored.text,
        updatedAt: this.rules.draftInstantAfter(draft.updatedAt, new Date()),
      });
      return version;
    });
  }

  async version(owner: OwnerRef, id: string, number: number): Promise<PromptVersionView> {
    return assertFound(
      await this.prompts.version(owner, id, number),
      () => new VersionNotFound(`${number}`),
    );
  }

  // The member's sessions of the actor run this version from their next preparation.
  async activate(owner: OwnerRef, actorType: ActorType, versionId: string): Promise<void> {
    assertAffected(
      await this.prompts.activate(owner, actorType, versionId),
      () => new VersionNotFound(versionId),
    );
  }

  // Back to the default: no version of the actor active, none deleted.
  deactivate(owner: OwnerRef, actorType: ActorType): Promise<void> {
    return this.prompts.deactivate(owner, actorType);
  }

  // Out of the library, its versions kept; refused while it holds the active version.
  async archive(owner: OwnerRef, id: string): Promise<void> {
    const archived = assertFound(
      await this.prompts.archive(owner, id, new Date()),
      () => new PromptIsActive(id),
    );
    assertAffected(archived, () => new PromptNotFound(id));
  }

  // What the member's sessions of the actor run instead of the Default instructions; null: those.
  activeVersionOf(
    owner: OwnerRef,
    actorType: ActorType,
  ): Promise<ActivePromptVersionRecord | null> {
    return this.prompts.activeVersionOf(owner, actorType);
  }

  private async addVersion(
    owner: OwnerRef,
    id: string,
    source: PromptText,
    description: string | null,
  ): Promise<PromptVersionView> {
    assertNoRefusal(this.rules.refusalOf(source.actorType, source.text));
    return this.prompts.addVersion(owner, {
      promptId: id,
      actorType: source.actorType,
      text: source.text,
      description,
    });
  }

  // What a new prompt's draft starts from, by the kind of its source.
  private startOf(owner: OwnerRef, actorType: ActorType, from: PromptSource): Promise<PromptStart> {
    switch (from.kind) {
      case 'blank':
        return Promise.resolve(BLANK_START);
      case 'default':
        return this.defaultStart(actorType);
      case 'version':
        return this.versionStart(owner, actorType, from.versionId);
    }
  }

  // The Default instructions as the file holds them now, their revision recorded first — once, by its
  // hash — so that the prompt's origin names a row even when the file changed since the API started.
  private async defaultStart(actorType: ActorType): Promise<PromptStart> {
    const revision = this.defaults.instructionsRevisionOf(actorType);
    await this.revisions.record([revision]);
    return { text: revision.text, originRevision: revision.hash };
  }

  private async versionStart(
    owner: OwnerRef,
    actorType: ActorType,
    versionId: string,
  ): Promise<PromptStart> {
    const text = assertFound(
      await this.prompts.versionTextById(owner, actorType, versionId),
      () => new VersionNotFound(versionId),
    );
    return { text, originRevision: null };
  }

  // What the member's Policy adds after each actor's prompt, as the run planner appends it to a
  // session's (RunPlannerService): the four read at once, each asked by its name.
  private async policyNotesOf(owner: OwnerRef): Promise<Record<ActorType, string>> {
    const [triage, resolver, planner, publisher] = await Promise.all([
      this.policyNoteOf(owner, 'triage'),
      this.policyNoteOf(owner, 'resolver'),
      this.policyNoteOf(owner, 'planner'),
      this.policyNoteOf(owner, 'publisher'),
    ]);
    return { triage, resolver, planner, publisher };
  }

  private async policyNoteOf(owner: OwnerRef, actorType: ActorType): Promise<string> {
    return this.policyPrompt.noteOf((await this.policies.forSession(owner, actorType)).grants);
  }
}

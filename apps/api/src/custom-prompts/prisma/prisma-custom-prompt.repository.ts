import { Injectable } from '@nestjs/common';
import type { ActorType } from '../../actors/actors.types';
import { PrismaService } from '../../prisma/prisma.service';
import { PrismaTransactions } from '../../prisma/prisma-transactions';
import { PrismaErrorsUtils } from '../../prisma/utils/prisma-errors.utils';
import type { OwnerRef } from '../../tenancy/tenancy.interface';
import {
  activeTextSelect,
  activeVersionSelect,
  CustomPromptMapper,
  draftSavedSelect,
  draftTextSelect,
  promptSummarySelect,
  promptVersionSelect,
  promptViewSelect,
  versionTextSelect,
} from '../custom-prompt.mapper';
import { CustomPromptRepository } from '../custom-prompt.repository';
import { PROMPT_ARCHIVED, PROMPT_IS_ACTIVE } from '../custom-prompts.constants';
import type {
  ActivePromptVersionRecord,
  DraftChange,
  DraftWrite,
  NewCustomPrompt,
  NewPromptVersion,
  PromptDraftState,
  PromptLibraryFacts,
  PromptText,
} from '../custom-prompts.interface';
import type { DraftSavedView, PromptVersionView, PromptView } from '../custom-prompts.types';

// The statements that change a prompt name its member and that it is open, in their `where`.
const OPEN = { archivedAt: null };

// The members' Custom prompts on PostgreSQL: `custom_prompts`, `prompt_drafts`, `prompt_versions`
// and `active_prompt_versions`, every statement naming the member, so that another's id reads as
// one that does not exist.
@Injectable()
export class PrismaCustomPromptRepository extends CustomPromptRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mapper: CustomPromptMapper,
    private readonly errors: PrismaErrorsUtils,
    private readonly transactions: PrismaTransactions,
  ) {
    super();
  }

  async library({ memberId }: OwnerRef): Promise<PromptLibraryFacts> {
    const [prompts, active] = await Promise.all([
      this.prisma.promptDraft.findMany({
        where: { memberId, prompt: OPEN },
        select: promptSummarySelect,
        orderBy: [{ prompt: { createdAt: 'asc' } }, { promptId: 'asc' }],
      }),
      this.prisma.activePromptVersion.findMany({
        where: { memberId },
        select: activeVersionSelect,
      }),
    ]);
    return {
      prompts: prompts.map((row) => this.mapper.toSummaryRecord(row)),
      active: active.map((row) => this.mapper.toActiveRecord(row)),
    };
  }

  async find({ memberId }: OwnerRef, id: string): Promise<PromptView | null> {
    const row = await this.prisma.promptDraft.findFirst({
      where: { promptId: id, memberId },
      select: promptViewSelect,
    });
    return row && this.mapper.toView(row);
  }

  async create(owner: OwnerRef, prompt: NewCustomPrompt): Promise<string> {
    const row = await this.transactions.client().customPrompt.create({
      data: this.mapper.toCreateData(owner, prompt),
      select: { id: true },
    });
    return row.id;
  }

  async rename({ memberId }: OwnerRef, id: string, name: string): Promise<number> {
    const { count } = await this.prisma.customPrompt.updateMany({
      where: { id, memberId, archivedAt: null },
      data: { name },
    });
    return count;
  }

  // One statement: the draft is written only while its instant is the one its editor read, and at an
  // instant after it, so of two saves from the same read, the second matches nothing.
  async saveDraft({ memberId }: OwnerRef, change: DraftChange): Promise<DraftSavedView | null> {
    const rows = await this.prisma.promptDraft.updateManyAndReturn({
      where: {
        promptId: change.promptId,
        memberId,
        updatedAt: new Date(change.expectedUpdatedAt),
        prompt: OPEN,
      },
      data: this.mapper.toDraftData(change.write),
      select: draftSavedSelect,
    });
    return rows.map((row) => this.mapper.toDraftSaved(row)).at(0) ?? null;
  }

  async isOpen({ memberId }: OwnerRef, id: string): Promise<boolean> {
    return (
      (await this.prisma.customPrompt.count({ where: { id, memberId, archivedAt: null } })) > 0
    );
  }

  async draftOf({ memberId }: OwnerRef, id: string): Promise<PromptDraftState | null> {
    const row = await this.transactions.client().promptDraft.findFirst({
      where: { promptId: id, memberId, prompt: OPEN },
      select: draftTextSelect,
    });
    return row && this.mapper.toDraftState(row);
  }

  async setDraft({ memberId }: OwnerRef, id: string, write: DraftWrite): Promise<void> {
    await this.transactions.client().promptDraft.updateMany({
      where: { promptId: id, memberId },
      data: this.mapper.toDraftData(write),
    });
  }

  async version(
    { memberId }: OwnerRef,
    id: string,
    number: number,
  ): Promise<PromptVersionView | null> {
    const row = await this.prisma.promptVersion.findFirst({
      where: { promptId: id, memberId, number },
      select: promptVersionSelect,
    });
    return row && this.mapper.toVersion(row);
  }

  async versionTextOf(
    { memberId }: OwnerRef,
    id: string,
    number: number,
  ): Promise<PromptText | null> {
    const row = await this.transactions.client().promptVersion.findFirst({
      where: { promptId: id, memberId, number, prompt: OPEN },
      select: versionTextSelect,
    });
    return row && this.mapper.toVersionText(row);
  }

  async versionTextById(
    { memberId }: OwnerRef,
    actorType: ActorType,
    versionId: string,
  ): Promise<string | null> {
    const row = await this.prisma.promptVersion.findFirst({
      where: { id: versionId, memberId, actorType },
      select: versionTextSelect,
    });
    return row && row.text;
  }

  // The next number read and the version written in the caller's Serializable transaction: two at
  // once read the same last number, and PostgreSQL refuses the second for the conflict
  // (prompt_versions_prompt_id_number_key), which PrismaTransactions runs again.
  async addVersion(owner: OwnerRef, version: NewPromptVersion): Promise<PromptVersionView> {
    const db = this.transactions.client();
    const last = await db.promptVersion.aggregate({
      where: { promptId: version.promptId, memberId: owner.memberId },
      _max: { number: true },
    });
    const row = await db.promptVersion.create({
      data: this.mapper.toVersionData(owner, version, (last._max.number ?? 0) + 1),
      select: promptVersionSelect,
    });
    return this.mapper.toVersion(row);
  }

  archive({ memberId }: OwnerRef, id: string, at: Date): Promise<number | null> {
    return this.prisma.customPrompt
      .updateMany({ where: { id, memberId, archivedAt: null }, data: { archivedAt: at } })
      .then((result): number | null => result.count)
      .catch((error: unknown) =>
        this.errors.isTriggerRefusal(error, PROMPT_IS_ACTIVE) ? null : Promise.reject(error),
      );
  }

  // One statement (INSERT … ON CONFLICT (member_id, actor_type) DO UPDATE): of two at once, both
  // pass and the row holds the last. The database refuses a version of another actor, of another
  // member, or of an archived prompt.
  activate(
    { tenantId, memberId }: OwnerRef,
    actorType: ActorType,
    versionId: string,
  ): Promise<number> {
    const activatedAt = new Date();
    return this.prisma.activePromptVersion
      .upsert({
        where: { memberId_actorType: { memberId, actorType } },
        create: { tenantId, memberId, actorType, versionId, activatedAt },
        update: { versionId, activatedAt },
        select: { versionId: true },
      })
      .then(() => 1)
      .catch((error: unknown) =>
        this.errors.isForeignKeyViolation(error) ||
        this.errors.isTriggerRefusal(error, PROMPT_ARCHIVED)
          ? 0
          : Promise.reject(error),
      );
  }

  async deactivate({ memberId }: OwnerRef, actorType: ActorType): Promise<void> {
    await this.prisma.activePromptVersion.deleteMany({ where: { memberId, actorType } });
  }

  async activeVersionOf(
    { memberId }: OwnerRef,
    actorType: ActorType,
  ): Promise<ActivePromptVersionRecord | null> {
    const row = await this.prisma.activePromptVersion.findUnique({
      where: { memberId_actorType: { memberId, actorType } },
      select: activeTextSelect,
    });
    return row && this.mapper.toActiveText(row);
  }
}

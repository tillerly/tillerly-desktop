import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { PromptRevisionRecord } from '../custom-prompts.interface';
import {
  PromptRevisionMapper,
  promptRevisionSelect,
  promptRevisionTextSelect,
} from '../prompt-revision.mapper';
import { PromptRevisionRepository } from '../prompt-revision.repository';
import type { PromptRevisionView } from '../custom-prompts.types';

// The Default prompts' revisions on PostgreSQL (`prompt_revisions`): every text a part has had, by
// its hash, recorded at each start and never changed nor deleted.
@Injectable()
export class PrismaPromptRevisionRepository extends PromptRevisionRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mapper: PromptRevisionMapper,
  ) {
    super();
  }

  // One statement, whoever starts at the same instant: a hash recorded already is skipped
  // (prompt_revisions_pkey), never rewritten. The conflict is named, never a bare ON CONFLICT DO
  // NOTHING — what Prisma's createMany skipDuplicates writes —, which would skip an index added later
  // too, silently (NO_SKIP_DUPLICATES). Answers how many were new.
  record(revisions: readonly PromptRevisionRecord[]): Promise<number> {
    const columns = this.mapper.toColumns(revisions);
    return this.prisma.$executeRaw`
      INSERT INTO prompt_revisions (hash, actor_type, part, text)
      SELECT revision.hash, revision.actor_type, revision.part, revision.text
      FROM UNNEST(
        ${columns.hashes}::text[],
        ${columns.actorTypes}::"ActorType"[],
        ${columns.parts}::"PromptPart"[],
        ${columns.texts}::text[]
      ) AS revision(hash, actor_type, part, text)
      ON CONFLICT (hash) DO NOTHING`;
  }

  async textOf(hash: string): Promise<string | null> {
    const row = await this.prisma.promptRevision.findUnique({
      where: { hash },
      select: promptRevisionTextSelect,
    });
    return row?.text ?? null;
  }

  async find(hash: string): Promise<PromptRevisionView | null> {
    const row = await this.prisma.promptRevision.findUnique({
      where: { hash },
      select: promptRevisionSelect,
    });
    return row && this.mapper.toView(row);
  }
}

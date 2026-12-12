import { Injectable } from '@nestjs/common';
import { actorTypeSchema } from '../actors/actors.validators';
import type { Prisma } from '../generated/prisma/client';
import type { PromptRevisionColumns, PromptRevisionRecord } from './custom-prompts.interface';
import { promptPartSchema } from './custom-prompts.validators';
import type { PromptRevisionRow } from './prisma/prisma-prompt-revision.types';
import type { PromptRevisionView } from './custom-prompts.types';

// The Default prompts' revisions' mapper: the selects their repository reads with, a row of
// prompt_revisions as GET /api/prompt-revisions/:hash answers it, and the revisions recorded at
// start as columns.
//
// What a revision's text is read with: its text, nothing else.
export const promptRevisionTextSelect = { text: true } satisfies Prisma.PromptRevisionSelect;

// A revision as GET /api/prompt-revisions/:hash answers it.
export const promptRevisionSelect = {
  actorType: true,
  part: true,
  text: true,
  firstSeenAt: true,
} satisfies Prisma.PromptRevisionSelect;

// A revision of a Default prompt's part ↔ a row of prompt_revisions; first_seen_at is the database's.
@Injectable()
export class PromptRevisionMapper {
  toColumns(revisions: readonly PromptRevisionRecord[]): PromptRevisionColumns {
    return {
      hashes: revisions.map((revision) => revision.hash),
      actorTypes: revisions.map((revision) => revision.actorType),
      parts: revisions.map((revision) => revision.part),
      texts: revisions.map((revision) => revision.text),
    };
  }

  toView(row: PromptRevisionRow): PromptRevisionView {
    return {
      actorType: actorTypeSchema.parse(row.actorType),
      part: promptPartSchema.parse(row.part),
      text: row.text,
      firstSeenAt: row.firstSeenAt.toISOString(),
    };
  }
}

import type { Prisma } from '../../generated/prisma/client';
import type {
  activeTextSelect,
  activeVersionSelect,
  draftSavedSelect,
  draftTextSelect,
  promptSummarySelect,
  promptVersionSelect,
  promptVersionSummarySelect,
  promptViewSelect,
  versionTextSelect,
} from '../custom-prompt.mapper';

export type PromptSummaryRow = Prisma.PromptDraftGetPayload<{ select: typeof promptSummarySelect }>;
export type PromptViewRow = Prisma.PromptDraftGetPayload<{ select: typeof promptViewSelect }>;
export type DraftTextRow = Prisma.PromptDraftGetPayload<{ select: typeof draftTextSelect }>;
export type DraftSavedRow = Prisma.PromptDraftGetPayload<{ select: typeof draftSavedSelect }>;
export type PromptVersionSummaryRow = Prisma.PromptVersionGetPayload<{
  select: typeof promptVersionSummarySelect;
}>;
export type PromptVersionRow = Prisma.PromptVersionGetPayload<{
  select: typeof promptVersionSelect;
}>;
export type VersionTextRow = Prisma.PromptVersionGetPayload<{ select: typeof versionTextSelect }>;
export type ActiveVersionRow = Prisma.ActivePromptVersionGetPayload<{
  select: typeof activeVersionSelect;
}>;
export type ActiveTextRow = Prisma.ActivePromptVersionGetPayload<{
  select: typeof activeTextSelect;
}>;

import type { AdrDraftBody } from '@tillerly/contracts/plans/drafts/drafts.types';
import { adrDraftBodySchema } from '@tillerly/contracts/plans/drafts/drafts.validators';
import type { PlanAdrView } from '@tillerly/contracts/plans/plans.types';
import { lengthOf } from '@tillerly/ui/lib/form/bounds';
import { itemsOf } from '@/lib/form/bounds';
import { parseWith, type FormResult } from '@tillerly/ui/lib/form/form';
import { i18n } from '@/lib/i18n/i18n';
import type { FieldIssues } from '@tillerly/ui/lib/form/field-issues';

// An ADR draft (POST /plans/:id/adrs, PATCH …/adrs/:adrId). The form holds only what the member
// changed.
export interface AdrFormValues {
  title: string;
  // The tags as typed: separated by commas.
  tags: string;
  body: string;
}

export type AdrEdits = Partial<AdrFormValues>;

export const NO_ADR_EDITS: AdrEdits = {};

const TAG_SEPARATOR = ',';
const TAGS_JOINED = ', ';

// A new ADR starts with the sections of an ADR.
export const adrFormOf = (adr: PlanAdrView | undefined): AdrFormValues =>
  adr === undefined
    ? { title: '', tags: '', body: i18n.t('plans:adrForm.template') }
    : { title: adr.title, tags: adr.tags.join(TAGS_JOINED), body: adr.body };

export const withAdrEdits = (adr: PlanAdrView | undefined, edits: AdrEdits): AdrFormValues => ({
  ...adrFormOf(adr),
  ...edits,
});

// The tags typed, each trimmed, the empty ones dropped.
export const tagsOf = (text: string): string[] =>
  text
    .split(TAG_SEPARATOR)
    .map((tag) => tag.trim())
    .filter(Boolean);

export const adrBody = ({ title, tags, body }: AdrFormValues): AdrDraftBody => ({
  title,
  tags: tagsOf(tags),
  body,
});

export const parseAdrForm = (values: AdrFormValues): FormResult<AdrDraftBody> =>
  parseWith(adrDraftBodySchema, adrBody(values));

// How many tags an ADR has, as the schema states it: the field's hint says it.
export const TAG_COUNT = itemsOf(adrDraftBodySchema.shape.tags);

export const ADR_ISSUES = {
  title: { key: 'plans:invalid.title', values: lengthOf(adrDraftBodySchema.shape.title) },
  tags: { key: 'plans:invalid.tags', values: TAG_COUNT },
  body: { key: 'plans:invalid.body', values: lengthOf(adrDraftBodySchema.shape.body) },
} satisfies FieldIssues;

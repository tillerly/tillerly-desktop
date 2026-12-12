import type { DomainTermBody } from '@tillerly/contracts/plans/drafts/drafts.types';
import { domainTermBodySchema } from '@tillerly/contracts/plans/drafts/drafts.validators';
import { lengthOf } from '@tillerly/ui/lib/form/bounds';
import { parseWith, type FormResult } from '@tillerly/ui/lib/form/form';
import type { FieldIssues } from '@tillerly/ui/lib/form/field-issues';

// A domain term (POST /plans/:id/domain-terms, PATCH …/domain-terms/:termId).
export const EMPTY_TERM: DomainTermBody = { term: '', definition: '' };

// Add term is offered once both are written.
export const termFilled = ({ term, definition }: DomainTermBody): boolean =>
  term !== '' && definition !== '';

export const parseTermForm = (values: DomainTermBody): FormResult<DomainTermBody> =>
  parseWith(domainTermBodySchema, values);

export const TERM_ISSUES = {
  term: { key: 'plans:invalid.term', values: lengthOf(domainTermBodySchema.shape.term) },
  definition: {
    key: 'plans:invalid.definition',
    values: lengthOf(domainTermBodySchema.shape.definition),
  },
} satisfies FieldIssues;

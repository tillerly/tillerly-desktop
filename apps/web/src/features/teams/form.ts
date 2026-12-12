import type { TeamBody } from '@tillerly/contracts/teams/teams.types';
import { teamBodySchema } from '@tillerly/contracts/teams/teams.validators';
import { maxLengthOf } from '@tillerly/ui/lib/form/bounds';
import { parseWith, type FormResult } from '@tillerly/ui/lib/form/form';
import type { FieldIssue } from '@tillerly/ui/lib/form/field-issues';

// A team's name, accepted by the contract's own request schema first.
export const parseTeamName = (name: string): FormResult<TeamBody> =>
  parseWith(teamBodySchema, { name });

export const FIELD_ISSUES: Record<'name', FieldIssue> = {
  name: { key: 'teams:invalid.name', values: maxLengthOf(teamBodySchema.shape.name) },
};

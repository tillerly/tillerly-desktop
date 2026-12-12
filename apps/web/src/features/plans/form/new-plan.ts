import type { CreatePlanBody } from '@tillerly/contracts/plans/plans.types';
import { createPlanBodySchema } from '@tillerly/contracts/plans/plans.validators';
import { lengthOf } from '@tillerly/ui/lib/form/bounds';
import { parseWith, type FormResult } from '@tillerly/ui/lib/form/form';
import type { FieldIssues } from '@tillerly/ui/lib/form/field-issues';
import { documentationChoiceOf } from '../documentation-choice';
import { epicBodyOf, NO_EPIC, type EpicChoice } from './epic';

// A new plan (POST /plans): its title, its epic, its repositories and its brief, accepted by the
// contract's own request schema before it is sent.
export interface NewPlanValues {
  title: string;
  // No epic until one is chosen: a plan's epic is optional.
  epic: EpicChoice;
  projectIds: string[];
  // The repository whose Documentation it publishes in, when asked; '' for none chosen.
  documentationProjectId: string;
  // The brief: the first message to the planner.
  brief: string;
}

export const EMPTY_NEW_PLAN: NewPlanValues = {
  title: '',
  epic: NO_EPIC,
  projectIds: [],
  documentationProjectId: '',
  brief: '',
};

export const newPlanBody = ({
  title,
  epic,
  projectIds,
  documentationProjectId,
  brief,
}: NewPlanValues): CreatePlanBody => ({
  title,
  projectIds,
  ...epicBodyOf(epic),
  documentationProjectId: documentationChoiceOf(documentationProjectId, projectIds),
  brief,
});

export const parseNewPlan = (values: NewPlanValues): FormResult<CreatePlanBody> =>
  parseWith(createPlanBodySchema, newPlanBody(values));

export const NEW_PLAN_ISSUES = {
  title: { key: 'plans:invalid.title', values: lengthOf(createPlanBodySchema.shape.title) },
  projectIds: { key: 'plans:invalid.projectIds' },
  brief: { key: 'plans:invalid.brief', values: lengthOf(createPlanBodySchema.shape.brief) },
} satisfies FieldIssues;

// The fields of a new plan that the schema refuses by name.
export type NewPlanField = keyof typeof NEW_PLAN_ISSUES;

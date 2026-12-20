import type { MutationStatus } from '@tanstack/react-query';
import type { CreatePlanBody } from '@tillerly/contracts/plans/plans.types';
import { createPlanBodySchema } from '@tillerly/contracts/plans/plans.validators';
import { lengthOf } from '@tillerly/ui/lib/form/bounds';
import { parseWith, type FormResult } from '@tillerly/ui/lib/form/form';
import type { FieldIssues } from '@tillerly/ui/lib/form/field-issues';
import type { GroupKey } from '@/lib/i18n/keys';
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
}: NewPlanValues): CreatePlanBody => {
  const { epicKey, createEpic } = epicBodyOf(epic);
  return {
    title,
    projectIds,
    epicKey,
    createEpic,
    documentationProjectId: documentationChoiceOf(documentationProjectId, projectIds),
    brief,
  };
};

export const parseNewPlan = (values: NewPlanValues): FormResult<CreatePlanBody> =>
  parseWith(createPlanBodySchema, newPlanBody(values));

export const NEW_PLAN_ISSUES = {
  title: { key: 'plans:invalid.title', values: lengthOf(createPlanBodySchema.shape.title) },
  projectIds: { key: 'plans:invalid.projectIds' },
  brief: { key: 'plans:invalid.brief', values: lengthOf(createPlanBodySchema.shape.brief) },
} satisfies FieldIssues;

// Whether something was typed or chosen in the new plan's form: compared with the empty form by what
// each field says.
export const newPlanChanged = (values: NewPlanValues): boolean =>
  JSON.stringify(values) !== JSON.stringify(EMPTY_NEW_PLAN);

// Whether leaving the new plan's form asks first, by where its start is: before it is sent, or after
// it was refused; never while it is on its way nor once made — the plan's own page is where it goes.
const ASKS_ON_LEAVING: Record<MutationStatus, boolean> = {
  idle: true,
  error: true,
  pending: false,
  success: false,
};

// Leaving a new plan of something typed or chosen, not started, asks whether to discard it.
export const newPlanLeaveAsks = (values: NewPlanValues, start: MutationStatus): boolean =>
  ASKS_ON_LEAVING[start] && newPlanChanged(values);

// Start planning waits for a repository checked, and says "Starting…" while the start is on its way.
export const canStartPlan = ({ projectIds }: NewPlanValues): boolean => projectIds.length > 0;

export const startWordOf = (pending: boolean): GroupKey<'plans', 'newPlan'> =>
  pending ? 'newPlan.starting' : 'newPlan.start';

// The fields of a new plan that the schema refuses by name.
export type NewPlanField = keyof typeof NEW_PLAN_ISSUES;

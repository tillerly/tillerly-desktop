import type { UpdatePlanBody, PlanDetailView } from '@tillerly/contracts/plans/plans.types';
import { updatePlanBodySchema } from '@tillerly/contracts/plans/plans.validators';
import { lengthOf } from '@tillerly/ui/lib/form/bounds';
import { parseWith, type FormResult } from '@tillerly/ui/lib/form/form';
import { inputValueOf, orNull } from '@/lib/form/form';
import type { FieldIssues } from '@tillerly/ui/lib/form/field-issues';
import { documentationChoiceOf } from '../documentation-choice';
import { epicBodyOf, epicChoiceOf, type EpicChoice } from './epic';

// The plan's form on the Details tab (PATCH /plans/:id). The form holds only what the member
// changed: a field nobody touched follows the plan as it is read again. Its repositories are not the
// form's: each is added or taken out at once (below).
export interface PlanFormValues {
  title: string;
  summary: string;
  epic: EpicChoice;
  // The plan's repositories, as last read: where the epics are searched and the ADRs published.
  projectIds: string[];
  // The repository whose Documentation it publishes in, when asked; '' for none chosen.
  documentationProjectId: string;
}

export type PlanEdits = Partial<Omit<PlanFormValues, 'projectIds'>>;

export const NO_PLAN_EDITS: PlanEdits = {};

type PlanFacts = Pick<
  PlanDetailView,
  'title' | 'summary' | 'epicKey' | 'createEpic' | 'repositories' | 'publishesIn'
>;

// The plan as the form shows it, each field the member's edit when there is one.
export const withPlanEdits = (plan: PlanFacts, edits: PlanEdits): PlanFormValues => ({
  title: edits.title ?? plan.title,
  summary: edits.summary ?? inputValueOf(plan.summary),
  epic: edits.epic ?? epicChoiceOf(plan),
  projectIds: plan.repositories.map((repository) => repository.id),
  // The repository it publishes in, as the API resolved it: what the field shows is what happens.
  documentationProjectId: edits.documentationProjectId ?? plan.publishesIn?.projectId ?? '',
});

// An emptied summary is none; the epic is sent only while no ticket is published (epicLockedOf):
// once locked, neither of its fields is.
export const planBody = (values: PlanFormValues, locked: boolean): UpdatePlanBody => {
  const epic = epicBodyOf(values.epic);
  return {
    title: values.title,
    summary: orNull(values.summary),
    documentationProjectId: documentationChoiceOf(values.documentationProjectId, values.projectIds),
    epicKey: locked ? undefined : epic.epicKey,
    createEpic: locked ? undefined : epic.createEpic,
  };
};

export const parsePlanForm = (
  values: PlanFormValues,
  locked: boolean,
): FormResult<UpdatePlanBody> => parseWith(updatePlanBodySchema, planBody(values, locked));

// A repository added to the plan, or taken out, at once: sent as a change, so that one the
// planner added meanwhile is kept.
export const addRepositoryBody = (projectId: string): UpdatePlanBody => ({
  addProjectIds: [projectId],
});

export const removeRepositoryBody = (projectId: string): UpdatePlanBody => ({
  removeProjectIds: [projectId],
});

export const PLAN_ISSUES = {
  title: {
    key: 'plans:invalid.title',
    values: lengthOf(updatePlanBodySchema.shape.title.unwrap()),
  },
  summary: {
    key: 'plans:invalid.summary',
    values: lengthOf(updatePlanBodySchema.shape.summary.unwrap().unwrap()),
  },
} satisfies FieldIssues;

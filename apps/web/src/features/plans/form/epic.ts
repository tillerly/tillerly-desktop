import type { CreatePlanBody, PlanDetailView } from '@tillerly/contracts/plans/plans.types';

// The epic of a plan (CONTEXT.md, Epic), as the new plan's form and the Plan tab hold it and send it.
//
// A plan's epic: none, a new one created when it is published, or one of the open epics of its
// repositories' tracker.
export type EpicMode = 'none' | 'new' | 'existing';

// What the epic field holds: none, a new one, or an open epic of the tracker, with its title.
export interface EpicChoice {
  mode: EpicMode;
  key: string;
  summary: string;
}

export const NO_EPIC: EpicChoice = { mode: 'none', key: '', summary: '' };

// How each choice is sent: an existing epic by its key; a new one asked for; none, neither.
const EPIC_BODY: Record<EpicMode, (key: string) => Pick<CreatePlanBody, 'epicKey' | 'createEpic'>> =
  {
    none: () => ({ epicKey: null, createEpic: false }),
    new: () => ({ epicKey: null, createEpic: true }),
    existing: (key) => ({ epicKey: key, createEpic: false }),
  };

export const epicBodyOf = ({ mode, key }: EpicChoice) => EPIC_BODY[mode](key);

// The epic a plan has, as the field shows it; the title of an existing one is not read with it.
export const epicChoiceOf = ({
  epicKey,
  createEpic,
}: Pick<PlanDetailView, 'epicKey' | 'createEpic'>): EpicChoice => {
  const withoutKey: EpicMode = createEpic ? 'new' : 'none';
  return { mode: epicKey ? 'existing' : withoutKey, key: epicKey ?? '', summary: '' };
};

import { i18n } from '@/lib/i18n/i18n';
import type { PlanRepositoryView } from '@tillerly/contracts/plans/plans.types';
import type { ProjectView } from '@tillerly/contracts/projects/projects.types';
import type { GroupKey } from '@/lib/i18n/keys';

type Candidate = Pick<ProjectView, 'id' | 'name' | 'enabled' | 'present'>;

const matches = (name: string, search: string): boolean =>
  name.toLowerCase().includes(search.trim().toLowerCase());

const byName = (a: Candidate, b: Candidate): number => a.name.localeCompare(b.name);

// The enabled first, then by name.
const enabledFirst = (a: Candidate, b: Candidate): number =>
  Number(b.enabled) - Number(a.enabled) || byName(a, b);

// The repositories of a plan: the ones a new plan or the Details tab offers, and how they are named.
//
// How a repository is offered to a plan: checked freely; listed but not checkable until it is
// enabled on Settings › Projects (a ticket of a disabled one could not be implemented); one of
// the plan's that left the repositories folder, only to be taken out.
export type RepositoryOffer = 'offered' | 'notEnabled' | 'notPresent';

// Whether a repository's checkbox is disabled, by how it is offered.
export const OFFER_DISABLED: Record<RepositoryOffer, boolean> = {
  offered: false,
  notEnabled: true,
  notPresent: false,
};

// Whether a repository has a note under its name saying why, which its checkbox is described by.
export const OFFER_NOTED: Record<RepositoryOffer, boolean> = {
  offered: false,
  notEnabled: true,
  notPresent: true,
};

// The first that holds says how a repository is offered; none, it is offered. One the plan already
// has is never held back: it can always be taken out.
const OFFER_RULES: readonly {
  holds: (project: Candidate, owned: boolean) => boolean;
  offer: RepositoryOffer;
}[] = [
  { holds: (project) => !project.present, offer: 'notPresent' },
  { holds: (project, owned) => !project.enabled && !owned, offer: 'notEnabled' },
];

// `own`: the repositories the plan has, as saved — for a new plan, those checked.
export const offerOf = (project: Candidate, own: readonly string[]): RepositoryOffer =>
  OFFER_RULES.find((rule) => rule.holds(project, own.includes(project.id)))?.offer ?? 'offered';

// Enter in the search of a new plan's repositories would submit its form, and start the plan with
// the repositories checked so far: the search answers nothing to it, and the plan starts from its
// button.
export const isSearchSubmit = ({ key }: { key: string }): boolean => key === 'Enter';

// The repositories a new plan lists: the ones still in the repositories folder that match the
// search, a checked one whatever the search; the enabled first, then by name. One not enabled is
// listed, not checkable (offerOf), so that the member sees where to enable it.
export const newPlanCandidatesOf = <P extends Candidate>(
  projects: readonly P[],
  { selected, search }: { selected: readonly string[]; search: string },
): P[] =>
  projects
    .filter(
      (project) =>
        project.present && (selected.includes(project.id) || matches(project.name, search)),
    )
    .sort(enabledFirst);

// What a new plan's list says when it lists none: no repository in the folder or imported at all —
// the search could find nothing, whatever is typed —, else none that matches the search.
export const noCandidateOf = (
  projects: readonly Pick<Candidate, 'present'>[],
): GroupKey<'plans', 'newPlan'> =>
  projects.some((project) => project.present) ? 'newPlan.noMatch' : 'newPlan.noRepository';

// The legend of a new plan's repositories: how many are checked, once one is.
export const pickerLegendOf = (picked: number): GroupKey<'plans', 'newPlan'> =>
  picked > 0 ? 'newPlan.repositoriesPicked' : 'newPlan.repositories';

// What **+ Add repository** offers: the member's enabled repositories in the folder that
// the plan has not, by name (a ticket of a disabled one could not be implemented).
export const addableOf = <P extends Candidate>(
  projects: readonly P[],
  own: readonly string[],
): P[] =>
  projects
    .filter((project) => project.present && project.enabled && !own.includes(project.id))
    .sort(byName);

// A plan keeps a repository (the API's PLAN_WITHOUT_REPOSITORY): its last is not offered to be taken
// out.
export const isRemovable = (repositories: readonly PlanRepositoryView[]): boolean =>
  repositories.length > 1;

export const toggled = (ids: readonly string[], id: string): string[] =>
  ids.includes(id) ? ids.filter((value) => value !== id) : ids.concat(id);

export const repositoryNamesOf = (
  repositories: readonly Pick<PlanRepositoryView, 'name'>[],
): string => repositories.map((repository) => repository.name).join(i18n.t('plans:listSeparator'));

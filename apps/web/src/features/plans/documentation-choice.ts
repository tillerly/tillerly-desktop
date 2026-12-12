import type { ProjectView } from '@tillerly/contracts/projects/projects.types';

type DocumentedProject = Pick<ProjectView, 'id' | 'name' | 'connectors'>;

// Which repository of a plan its ADRs and terms are published in: the one the plan names,
// asked only when its repositories' Documentation differs; else the API takes the first with one
// (`publishesIn`), in its own order of the plan's repositories — so the page never guesses it.
//
// The repositories of the plan, in its order, that have a Documentation connector.
export const documentedOf = <P extends DocumentedProject>(
  projects: readonly P[],
  projectIds: readonly string[],
): P[] =>
  projectIds.flatMap((id) =>
    projects.filter((project) => project.id === id && project.connectors.documentation !== null),
  );

const placeOf = ({ connectors: { documentation } }: DocumentedProject): string =>
  [documentation?.connectorId, documentation?.adrLocation, documentation?.domainLocation].join('|');

// The plan asks where only when two of its repositories publish in different places.
export const documentationDiffers = (
  projects: readonly DocumentedProject[],
  projectIds: readonly string[],
): boolean => new Set(documentedOf(projects, projectIds).map(placeOf)).size > 1;

// What the select shows: the chosen repository while it is a documented one of the plan, else none
// chosen.
export const choiceShownOf = (
  projects: readonly DocumentedProject[],
  projectIds: readonly string[],
  chosen: string,
): string =>
  documentedOf(projects, projectIds).some((project) => project.id === chosen) ? chosen : '';

// What a plan's body sends: the choice while it names one of the plan's repositories, else none
// (the API then takes the first documented one).
export const documentationChoiceOf = (
  chosen: string,
  projectIds: readonly string[],
): string | null => (projectIds.includes(chosen) ? chosen : null);

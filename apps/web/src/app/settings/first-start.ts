import { HARNESS_PATH } from '@/lib/pages/paths/harness';
import { RUNNER_PATH } from '@/lib/pages/paths/runner';
import { PROJECTS_PATH } from '@/lib/pages/paths/workspace';
import type { HarnessView } from '@tillerly/contracts/harnesses/harnesses.types';
import type { ProjectView } from '@tillerly/contracts/projects/projects.types';
import type { RunnerView } from '@tillerly/contracts/runners/runners.types';

// What the agents need before they can work, in the order the first start fills it: the member's
// Runner, the harness, the folder, a project with its tickets.
export type FirstStartStep = 'runner' | 'harness' | 'folder' | 'project';

export interface FirstStartFacts {
  runner: RunnerView | null;
  harnesses: readonly HarnessView[];
  reposRoot: string | null;
  projects: readonly ProjectView[];
}

export interface FirstStartItem {
  step: FirstStartStep;
  done: boolean;
  to: string;
}

// The harness in use, checked and with the model every agent runs on.
const harnessReady = ({ harnesses }: FirstStartFacts): boolean =>
  harnesses.some(
    ({ selected, configuration }) =>
      selected && configuration?.status === 'ok' && configuration.defaultModelId !== null,
  );

const STEPS: readonly {
  step: FirstStartStep;
  done: (facts: FirstStartFacts) => boolean;
  to: string;
}[] = [
  { step: 'runner', done: ({ runner }) => runner !== null, to: RUNNER_PATH },
  { step: 'harness', done: harnessReady, to: HARNESS_PATH },
  { step: 'folder', done: ({ reposRoot }) => reposRoot !== null, to: PROJECTS_PATH },
  {
    step: 'project',
    done: ({ projects }) =>
      projects.some((project) => project.enabled && project.connectors.tickets !== null),
    to: PROJECTS_PATH,
  },
];

// The steps, in their order: what the checklist's place is kept for while its facts load.
export const FIRST_START_STEPS: readonly FirstStartStep[] = STEPS.map(({ step }) => step);

export const checklistOf = (facts: FirstStartFacts): FirstStartItem[] =>
  STEPS.map(({ step, done, to }) => ({ step, done: done(facts), to }));

export const allDone = (items: readonly FirstStartItem[]): boolean =>
  items.every((item) => item.done);

// How many steps are done, beside the checklist's title.
export const doneCountOf = (items: readonly FirstStartItem[]): number =>
  items.filter((item) => item.done).length;

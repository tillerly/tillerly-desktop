import type { ParseKeys } from 'i18next';
import type { FirstStartStep } from './first-start';

type FirstStartKey = Extract<ParseKeys<'shell'>, `firstStart.${string}`>;
type SectionKey = Extract<ParseKeys<'shell'>, `settings.${string}`>;

// How each step of the first start reads, done and to do, and the section of Settings that does it.
export const FIRST_START_STEP: Record<
  FirstStartStep,
  { done: FirstStartKey; todo: FirstStartKey; section: SectionKey }
> = {
  runner: {
    done: 'firstStart.runner.done',
    todo: 'firstStart.runner.todo',
    section: 'settings.runner',
  },
  harness: {
    done: 'firstStart.harness.done',
    todo: 'firstStart.harness.todo',
    section: 'settings.harness',
  },
  folder: {
    done: 'firstStart.folder.done',
    todo: 'firstStart.folder.todo',
    section: 'settings.projects',
  },
  project: {
    done: 'firstStart.project.done',
    todo: 'firstStart.project.todo',
    section: 'settings.projects',
  },
};

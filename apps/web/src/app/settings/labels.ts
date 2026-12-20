import type { MeView } from '@tillerly/contracts/members/members.types';
import type { ParseKeys } from 'i18next';
import { organizationNameOf } from '@/features/members';
import { i18n } from '@/lib/i18n/i18n';
import type { FirstStartStep } from './first-start';
import type { SettingsGroup } from './sections';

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

// What heads each group of Settings' sections, in the sidebar and in its menu (D218): **You**, then
// the organization, by its name.
const GROUP_LABEL: Record<SettingsGroup, (me: MeView) => string> = {
  you: () => i18n.t('shell:settings.you'),
  organization: organizationNameOf,
};

export const settingsGroupLabelOf = (group: SettingsGroup, me: MeView): string =>
  GROUP_LABEL[group](me);

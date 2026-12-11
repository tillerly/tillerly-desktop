import type { GroupKey } from '@/lib/i18n/keys';
import type { HarnessView } from '@tillerly/contracts/harnesses/harnesses.types';

// What a harness is, as a choice of the Harness row: the one the sessions run on, one that can
// be chosen instead, or one the service cannot run yet (no adapter, or not available).
export type HarnessCardState = 'selected' | 'available' | 'comingSoon';

export const cardStateOf = ({
  selected,
  available,
}: Pick<HarnessView, 'selected' | 'available'>): HarnessCardState => {
  if (selected) {
    return 'selected';
  }
  return available ? 'available' : 'comingSoon';
};

// Only a harness that can run sessions is a choice taken.
export const HARNESS_CHOOSABLE: Record<HarnessCardState, boolean> = {
  selected: true,
  available: true,
  comingSoon: false,
};

// The harness the sessions run on: its readiness, account, models and plan usage are the page's.
export const selectedHarnessOf = (harnesses: readonly HarnessView[]): HarnessView | undefined =>
  harnesses.find((harness) => harness.selected);

// What a choice says beside its name: of the one in use, whether the member's Runner found its CLI and
// on which machine; of another, what it is; of one not built yet, that it comes later.
export interface ChoiceNote {
  key: GroupKey<'harness', 'choice'>;
  machine: string;
}

type Configuration = HarnessView['configuration'];

// Of the harness in use, the first that holds: never checked, its CLI not found, found on the Runner's
// machine, found by a check recorded before the Runner named its machine, which names none.
const FOUND_RULES: readonly {
  holds: (configuration: Configuration) => boolean;
  key: ChoiceNote['key'];
}[] = [
  { holds: ({ checkedAt }) => checkedAt === null, key: 'choice.notChecked' },
  { holds: ({ resolvedBinaryPath }) => resolvedBinaryPath === null, key: 'choice.notFound' },
  { holds: ({ checkedOn }) => checkedOn !== null, key: 'choice.foundOn' },
];

const NOTE_OF: Record<
  HarnessCardState,
  (configuration: Configuration) => ChoiceNote['key'] | null
> = {
  selected: (configuration) =>
    FOUND_RULES.find((rule) => rule.holds(configuration))?.key ?? 'choice.found',
  available: () => null,
  comingSoon: () => 'choice.comingSoon',
};

// The note beside a harness's name; none for one that can be chosen, whose description says it.
export const choiceNoteOf = (harness: HarnessView): ChoiceNote | null => {
  const key = NOTE_OF[cardStateOf(harness)](harness.configuration);
  return key === null ? null : { key, machine: harness.configuration.checkedOn ?? '' };
};

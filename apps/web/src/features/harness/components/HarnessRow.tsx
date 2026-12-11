import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { RadioGroup } from '@tillerly/ui/atoms/radio-group';
import { ChoiceCard } from '@tillerly/ui/molecules/ChoiceCard';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { SettingRow } from '@tillerly/ui/molecules/SettingRow';
import { cardStateOf, choiceNoteOf, HARNESS_CHOOSABLE, selectedHarnessOf } from '../harness-card';
import { useSelectHarness } from '../queries';
import { HarnessReadiness } from './HarnessReadiness';
import type { HarnessView } from '@tillerly/contracts/harnesses/harnesses.types';

// A harness among the choices: its name, and what it says beside it (choiceNoteOf), or what it is.
const HarnessChoice = ({ harness }: { harness: HarnessView }) => {
  const { t } = useTranslation('harness');
  const id = useId();
  const note = choiceNoteOf(harness);
  return (
    <ChoiceCard
      id={id}
      value={harness.id}
      disabled={!HARNESS_CHOOSABLE[cardStateOf(harness)]}
      title={
        <span className="flex w-full items-baseline justify-between gap-3">
          {harness.name}
          <span className="font-mono text-xs font-normal text-text-3">
            {note && t(note.key, { machine: note.machine })}
          </span>
        </span>
      }
    />
  );
};

// The readiness of the harness in use, keyed by it: another one selected starts its CLI's path again.
const Readiness = ({ harness }: { harness: HarnessView | undefined }) => {
  if (harness === undefined) {
    return null;
  }
  return <HarnessReadiness key={harness.id} harness={harness} />;
};

// The Harness row: every harness the service knows, the one in use chosen — choosing another
// selects it at once, its refusal said under them —, and under them the readiness of the one in use.
export const HarnessRow = ({ harnesses }: { harnesses: readonly HarnessView[] }) => {
  const { t } = useTranslation('harness');
  const select = useSelectHarness();
  const selected = selectedHarnessOf(harnesses);
  return (
    <SettingRow title={t('harnessRow.title')} hint={t('harnessRow.hint')}>
      <RadioGroup
        aria-label={t('harnessRow.title')}
        value={selected?.id ?? ''}
        onValueChange={(id) => select.mutate(id)}
      >
        {harnesses.map((harness) => (
          <HarnessChoice key={harness.id} harness={harness} />
        ))}
      </RadioGroup>
      <ErrorNotice error={select.error} />
      <Readiness harness={selected} />
    </SettingRow>
  );
};

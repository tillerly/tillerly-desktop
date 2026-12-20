import { useTranslation } from 'react-i18next';
import { isAwaiting, useRunnerAsk } from '@/features/my-runner';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { StatusGlyph } from '@tillerly/ui/molecules/StatusGlyph';
import { READINESS_GLYPH } from '../labels';
import { useCheckHarness } from '../queries';
import { clientOf } from '@/lib/desktop/desktop';
import { askNoteIn } from '../runner-answer';
import { CliLocation } from './CliLocation';
import { HarnessFacts } from './HarnessFacts';
import { RunnerAskNote } from './RunnerAskNote';
import type { HarnessView } from '@tillerly/contracts/harnesses/harnesses.types';

// Whether sessions can start on the harness in use, as the member's Runner last checked it on its
// machine: its glyph and message, the facts of the check, Check now — which asks the Runner
// and spins while the API awaits its report —, and where its CLI is.
export const HarnessReadiness = ({ harness }: { harness: HarnessView }) => {
  const { t } = useTranslation('harness');
  const check = useCheckHarness();
  const { configuration } = harness;
  const { canAsk, note } = useRunnerAsk(configuration.answer, askNoteIn(clientOf()));
  return (
    <div className="flex flex-col gap-2">
      <p className="flex items-baseline gap-2 text-sm">
        <StatusGlyph state={READINESS_GLYPH[configuration.status]} />
        <span>{configuration.statusMessage ?? t('configuration.notCheckedYet')}</span>
      </p>
      <HarnessFacts configuration={configuration} />
      <div>
        <BusyButton
          variant="outline"
          size="sm"
          busy={isAwaiting(check.isPending, configuration.answer)}
          disabled={!canAsk}
          onClick={() => check.mutate(harness.id)}
        >
          {t('configuration.checkNow')}
        </BusyButton>
      </div>
      <RunnerAskNote note={note} />
      <ErrorNotice error={check.error} />
      <CliLocation harness={harness} />
    </div>
  );
};

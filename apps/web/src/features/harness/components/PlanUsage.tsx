import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { answerOf, isAwaiting, useRunnerAsk } from '@/features/my-runner';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { Async } from '@tillerly/ui/organisms/Async';
import { wordsOf } from '../guidance';
import { useHarnessUsage, useRefreshHarnessUsage } from '../queries';
import { clientOf } from '@/lib/desktop/desktop';
import { askNoteIn } from '../runner-answer';
import { RefreshUsageButton } from './RefreshUsageButton';
import { RunnerAskNote } from './RunnerAskNote';
import { UsageReading } from './UsageReading';
import type { HarnessView } from '@tillerly/contracts/harnesses/harnesses.types';

// How much of each limit of the plan the account has used, as the harness tells it (/usage of
// Claude Code, which runs no model) on the member's Runner, in the detail pane: the agents
// count against the same limits as the member. Refresh asks the Runner, and spins while the API
// awaits its reading.
export const PlanUsage = ({ harness }: { harness: HarnessView }) => {
  const { t } = useTranslation('harness');
  const id = useId();
  const usage = useHarnessUsage(harness.id);
  const refresh = useRefreshHarnessUsage();
  const answer = answerOf(usage.data);
  const { canAsk, note } = useRunnerAsk(answer, askNoteIn(clientOf()));
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id={id} className="text-sm font-semibold">
          {t('usage.title')}
        </h2>
        <p className="text-xs text-text-3">{t('usage.source', wordsOf(harness))}</p>
      </header>
      <Async query={usage}>{(reading) => <UsageReading reading={reading} />}</Async>
      <div className="flex flex-wrap items-center gap-3">
        <RefreshUsageButton
          reading={usage.data}
          busy={isAwaiting(refresh.isPending, answer)}
          disabled={!canAsk}
          onRefresh={() => refresh.mutate(harness.id)}
        />
      </div>
      <RunnerAskNote note={note} />
      <ErrorNotice error={refresh.error} />
      <p className="text-xs text-text-3">{t('usage.shared')}</p>
    </section>
  );
};

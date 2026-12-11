import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { dollar } from '@tillerly/ui/lib/format/format';
import { Progress } from '@tillerly/ui/atoms/progress';
import { Async } from '@tillerly/ui/organisms/Async';
import { costBarsOf } from '../cost-bars';
import { COST_ACTOR } from '../labels';
import { useCostTotals } from '../queries';
import type { CostTotals } from '@tillerly/contracts/runs/views/views.types';

// A figure of the line: its window, and the dollars in Geist Mono (D142).
const Figure = ({ label, usd, hint }: { label: string; usd: number; hint?: string }) => (
  <div className="flex flex-col gap-0.5">
    <dt className="text-xs text-text-3">{label}</dt>
    <dd className="font-mono text-lg">{dollar(usd)}</dd>
    <dd className="text-xs text-text-3 empty:hidden">{hint}</dd>
  </div>
);

const Totals = ({ totals }: { totals: CostTotals }) => {
  const { t } = useTranslation('runs');
  return (
    <>
      <dl className="grid grid-cols-3 gap-3">
        <Figure
          label={t('costs.today')}
          usd={totals.todayUsd}
          hint={t('costs.sessionsToday', { count: totals.runsToday })}
        />
        <Figure label={t('costs.last7Days')} usd={totals.last7DaysUsd} />
        <Figure label={t('costs.last30Days')} usd={totals.last30DaysUsd} />
      </dl>
      <ul className="flex flex-col">
        {costBarsOf(totals.byActor).map((bar) => (
          <li
            key={bar.type}
            className="grid grid-cols-[6rem_minmax(0,1fr)_5rem] items-center gap-3 border-b border-row-border py-2 text-sm last:border-b-0"
          >
            <span>{t(COST_ACTOR[bar.type])}</span>
            <Progress
              value={bar.share}
              aria-label={t('costs.barLabel', {
                agent: t(COST_ACTOR[bar.type]),
                amount: dollar(bar.usd),
              })}
            />
            <span className="text-right font-mono text-xs">{dollar(bar.usd)}</span>
          </li>
        ))}
      </ul>
      <p className="text-xs text-text-3">
        {t('costs.byActor')} {t('costs.total', { amount: dollar(totals.totalUsd) })}
      </p>
    </>
  );
};

// What the agents of the organization cost: today, the last 7 and 30 days, and the last 7
// days by agent, in dollars at API prices as the harness estimates them.
export const CostSummary = () => {
  const { t } = useTranslation('runs');
  const id = useId();
  const totals = useCostTotals();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id={id} className="text-sm font-semibold">
          {t('costs.title')}
        </h2>
        <p className="text-xs text-text-3">{t('costs.description')}</p>
      </header>
      <Async query={totals}>{(read) => <Totals totals={read} />}</Async>
    </section>
  );
};

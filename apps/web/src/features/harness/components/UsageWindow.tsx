import type { HarnessUsageWindow } from '@tillerly/runner/protocol/harnesses/harnesses.types';
import { useTranslation } from 'react-i18next';
import { Progress } from '@tillerly/ui/atoms/progress';
import { count } from '@tillerly/ui/lib/format/format';
import { cn } from '@tillerly/ui/lib/utils';
import { barValueOf, isNearLimit } from '../plan-usage';

const ResetsAt = ({ resets }: { resets: string | null }) => {
  const { t } = useTranslation('harness');
  if (resets === null) {
    return null;
  }
  return (
    <span className="text-xs text-muted-foreground">{t('usage.resets', { when: resets })}</span>
  );
};

// One limit of the plan: how much of it is used, in the destructive colour near its end, and
// when it starts again.
export const UsageWindow = ({ window }: { window: HarnessUsageWindow }) => {
  const { t } = useTranslation('harness');
  const percent = count(window.percent);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-medium">{window.label}</span>
        <span className="tabular-nums">{t('usage.used', { percent })}</span>
      </div>
      <Progress
        value={barValueOf(window.percent)}
        aria-label={t('usage.windowLabel', { label: window.label, percent })}
        className={cn(
          isNearLimit(window.percent) && '*:data-[slot=progress-indicator]:bg-destructive',
        )}
      />
      <ResetsAt resets={window.resets} />
    </div>
  );
};

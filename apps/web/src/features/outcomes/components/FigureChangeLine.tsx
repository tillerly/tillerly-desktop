import { useTranslation } from 'react-i18next';
import { cn } from '@tillerly/ui/lib/utils';
import type { FigureChange } from '../change';
import { changeLabelOf } from '../labels';
import { CHANGE_ICON, CHANGE_TONE_CLASS } from '../tones';

// A figure's change on the previous period: its arrow, coloured by better or worse, and the
// words; nothing to compare when the previous period had none of it.
export const FigureChangeLine = ({ change }: { change: FigureChange | null }) => {
  const { t } = useTranslation('outcomes');
  if (change === null) {
    return <span className="text-xs text-muted-foreground">{t('change.none')}</span>;
  }
  const Icon = CHANGE_ICON[change.direction];
  return (
    <span className="flex items-center gap-1 text-xs text-muted-foreground">
      <Icon aria-hidden className={cn('size-3.5 shrink-0', CHANGE_TONE_CLASS[change.tone])} />
      {changeLabelOf(change)}
    </span>
  );
};

import { useTranslation } from 'react-i18next';
import { Skeleton } from '@tillerly/ui/atoms/skeleton';
import { Fact } from '@tillerly/ui/molecules/Fact';
import { slotCountsOf } from '../slots';
import { SlotsAsync } from './SlotsAsync';

// The resolvers busy out of all of them, and the sessions queued, beside the Runner's name.
export const SlotFacts = () => {
  const { t } = useTranslation('runner');
  return (
    <SlotsAsync loading={<Skeleton className="h-9 w-32" />}>
      {({ rows, runs }) => {
        const counts = slotCountsOf(rows, runs);
        return (
          <>
            <Fact
              label={t('status.busy')}
              value={t('status.busyValue', { busy: counts.busy, resolvers: counts.resolvers })}
            />
            <Fact label={t('status.queued')} value={counts.queued} />
          </>
        );
      }}
    </SlotsAsync>
  );
};

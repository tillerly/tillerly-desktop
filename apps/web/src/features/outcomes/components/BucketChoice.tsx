import type { PeriodBucket } from '@tillerly/contracts/common/common.types';
import { useTranslation } from 'react-i18next';
import { Segmented } from '@tillerly/ui/molecules/Segmented';
import { dayBucketAllowed, type DayRange } from '../periods';
import { OUTCOME_BUCKETS } from '../search';

interface BucketChoiceProps {
  range: DayRange;
  bucket: PeriodBucket;
  onBucket: (bucket: PeriodBucket) => void;
}

// Day, Week or Month: chosen from the period, changeable; Day disabled over a year of days,
// with why beside it.
export const BucketChoice = ({ range, bucket, onBucket }: BucketChoiceProps) => {
  const { t } = useTranslation('outcomes');
  const dayAllowed = dayBucketAllowed(range);
  return (
    <div className="flex items-center gap-2">
      <Segmented
        size="sm"
        label={t('bucket.label')}
        value={bucket}
        options={OUTCOME_BUCKETS.map((choice) => ({
          value: choice,
          label: t(`bucket.${choice}`),
          disabled: choice === 'day' && !dayAllowed,
        }))}
        onChange={(value) => {
          const chosen = OUTCOME_BUCKETS.find((choice) => choice === value);
          if (chosen !== undefined) {
            onBucket(chosen);
          }
        }}
      />
      {!dayAllowed && (
        <span className="text-xs text-muted-foreground">{t('bucket.dayTooLong')}</span>
      )}
    </div>
  );
};

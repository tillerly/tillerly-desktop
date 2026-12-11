import type { PeriodBucket } from '@tillerly/contracts/common/common.types';
import type { DayRange } from '../periods';
import type { ScopeOption } from '../scopes';
import type { OutcomesSearch } from '../search';
import { BucketChoice } from './BucketChoice';
import { PeriodPicker } from './PeriodPicker';
import { ScopeSelect } from './ScopeSelect';

interface OutcomesControlsProps {
  search: OutcomesSearch;
  scopes: readonly ScopeOption[];
  today: string;
  historyFrom: string | null;
  onScope: (option: ScopeOption) => void;
  onPeriod: (range: DayRange) => void;
  onBucket: (bucket: PeriodBucket) => void;
}

// The head of Outcomes (the brief): whose figures, over which days, by which granularity.
export const OutcomesControls = ({
  search,
  scopes,
  today,
  historyFrom,
  onScope,
  onPeriod,
  onBucket,
}: OutcomesControlsProps) => (
  <>
    <ScopeSelect options={scopes} search={search} onScope={onScope} />
    <PeriodPicker range={search} today={today} historyFrom={historyFrom} onPeriod={onPeriod} />
    <BucketChoice range={search} bucket={search.bucket} onBucket={onBucket} />
  </>
);

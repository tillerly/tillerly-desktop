import { Skeleton } from '@tillerly/ui/atoms/skeleton';
import { OUTCOME_METRICS } from '../metrics';

// While the first figures are read: the places of the tiles and of the chart kept (the brief).
export const OutcomesSkeleton = () => (
  <div role="status" aria-busy className="flex flex-col gap-6">
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {OUTCOME_METRICS.map((metric) => (
        <Skeleton key={metric} className="h-24 rounded-xl" />
      ))}
    </div>
    <Skeleton className="h-72 rounded-xl" />
  </div>
);

import { Skeleton } from '@tillerly/ui/atoms/skeleton';

// The sections of a tab, while the Policy loads: where its tabs, its tools and its lines will be.
const SKELETON_SECTIONS = 3;

// An agent's tab while the Policy loads: where its tabs, its tools and its lines will be.
export const PolicySkeleton = () => (
  <div className="flex max-w-3xl flex-col gap-6" aria-hidden="true">
    <Skeleton className="h-8 w-96" />
    {Array.from({ length: SKELETON_SECTIONS }, (_, index) => (
      <div key={index} className="flex flex-col gap-2">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    ))}
  </div>
);

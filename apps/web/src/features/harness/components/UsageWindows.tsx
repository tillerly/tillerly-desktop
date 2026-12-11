import type { HarnessUsageWindow } from '@tillerly/runner/protocol/harnesses/harnesses.types';
import { UsageWindow } from './UsageWindow';

// A bar per limit of the plan, one under the other; nothing when the reading has none.
export const UsageWindows = ({ windows }: { windows: readonly HarnessUsageWindow[] }) => {
  if (windows.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-col gap-4">
      {windows.map((window) => (
        <UsageWindow key={window.label} window={window} />
      ))}
    </div>
  );
};

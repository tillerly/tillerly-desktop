import { useTranslation } from 'react-i18next';
import { relative } from '@tillerly/ui/lib/format/format';
import { SHARES_LIMITS } from '../plan-usage';
import { UsageDetails } from './UsageDetails';
import { UsageMessage } from './UsageMessage';
import { UsageWindows } from './UsageWindows';
import type { HarnessUsageView } from '@tillerly/contracts/harnesses/harnesses.types';

const ReadAt = ({ readAt }: { readAt: string | null }) => {
  const { t } = useTranslation('harness');
  if (readAt === null) {
    return null;
  }
  return (
    <span className="text-xs text-muted-foreground">
      {t('usage.read', { when: relative(readAt) })}
    </span>
  );
};

// That the agents count against the limits read, beside a reading of a plan's (SHARES_LIMITS) alone.
const SharedLimits = ({ state }: Pick<HarnessUsageView, 'state'>) => {
  const { t } = useTranslation('harness');
  if (!SHARES_LIMITS[state]) {
    return null;
  }
  return <p className="text-xs text-text-3">{t('usage.shared')}</p>;
};

// A reading of the plan usage: what the harness said about it, a bar per limit, when the limits
// were read, what uses them, and that the agents use them too.
export const UsageReading = ({ reading }: { reading: HarnessUsageView }) => (
  <>
    <UsageMessage reading={reading} />
    <UsageWindows windows={reading.windows} />
    <ReadAt readAt={reading.readAt} />
    <UsageDetails details={reading.details} />
    <SharedLimits state={reading.state} />
  </>
);

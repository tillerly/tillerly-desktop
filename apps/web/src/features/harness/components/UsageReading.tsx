import { useTranslation } from 'react-i18next';
import { relative } from '@tillerly/ui/lib/format/format';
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

// A reading of the plan usage: what the harness said about it, a bar per limit, when the limits
// were read, and what uses them.
export const UsageReading = ({ reading }: { reading: HarnessUsageView }) => (
  <>
    <UsageMessage reading={reading} />
    <UsageWindows windows={reading.windows} />
    <ReadAt readAt={reading.readAt} />
    <UsageDetails details={reading.details} />
  </>
);

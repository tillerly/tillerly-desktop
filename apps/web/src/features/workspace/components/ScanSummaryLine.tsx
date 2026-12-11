import { useTranslation } from 'react-i18next';
import { FieldDescription } from '@tillerly/ui/atoms/field';
import { scanSummary, skippedCountOf } from '../scan-summary';
import type { ScanResult } from '@tillerly/contracts/projects/projects.types';

// What the last listing of the folder found; nothing before the first one, nor when it failed.
export const ScanSummaryLine = ({ result }: { result: ScanResult | null | undefined }) => {
  const { t } = useTranslation('workspace');
  if (!result) {
    return null;
  }
  const { key, values } = scanSummary(result);
  const skipped = skippedCountOf(result);
  return (
    <>
      <FieldDescription>{t(key, values)}</FieldDescription>
      {skipped !== null && (
        <FieldDescription>{t('scan.skipped', { count: skipped })}</FieldDescription>
      )}
    </>
  );
};

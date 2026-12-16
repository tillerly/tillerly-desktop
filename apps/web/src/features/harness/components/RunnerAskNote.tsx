import { Trans, useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { RUNNER_PATH } from '@/lib/pages/paths/runner';
import { linkClassName } from '@tillerly/ui/molecules/Link';
import type { GroupKey } from '@/lib/i18n/keys';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// The page a note sends the member to: Settings › This machine, where a Runner is paired.
// Made when the note renders, in the tenant shown: a link made at the module's load has no tenant.
const markup = () => ({
  runner: <Link to={inShownTenant(RUNNER_PATH)} className={linkClassName} />,
});

// Under Check or Refresh: why the member's Runner cannot be asked now, or that it did not answer
// what it was asked. The region is always there, so that a note that appears is announced.
export const RunnerAskNote = ({ note }: { note: GroupKey<'harness', 'runner'> | null }) => {
  const { t } = useTranslation('harness');
  return (
    <p role="status" className="text-xs text-muted-foreground empty:sr-only">
      {note && <Trans t={t} i18nKey={note} components={markup()} />}
    </p>
  );
};

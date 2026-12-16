import { Trans, useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { RUNNER_PATH } from '@/lib/pages/paths/runner';
import { linkClassName } from '@tillerly/ui/molecules/Link';
import type { ScanNote as ScanNoteKey } from '../scan-summary';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// The page a note sends the member to: Settings › This machine, where a Runner is paired.
// Made when the note renders, in the tenant shown: a link made at the module's load has no tenant.
const markup = () => ({
  runner: <Link to={inShownTenant(RUNNER_PATH)} className={linkClassName} />,
});

// Under the folder: why the member's Runner cannot list it now — the folder is saved all the
// same —, or that it did not answer. The region is always there, so that a note that appears is
// announced.
export const ScanNote = ({ note }: { note: ScanNoteKey }) => {
  const { t } = useTranslation('workspace');
  return (
    <p role="status" className="text-xs text-muted-foreground empty:sr-only">
      {note && <Trans t={t} i18nKey={note} components={markup()} />}
    </p>
  );
};

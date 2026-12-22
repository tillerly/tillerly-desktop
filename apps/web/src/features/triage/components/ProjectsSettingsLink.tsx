import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { PROJECTS_PATH } from '@/lib/pages/paths/workspace';
import { linkClassName } from '@tillerly/ui/molecules/Link';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// A sentence of the Triage page that sends the member to Settings › Projects, where a project is
// enabled and its Logs connector chosen, ending on the page's name as its link.
export const ProjectsSettingsLink = ({ before }: { before: string }) => {
  const { t } = useTranslation('triage');
  return (
    <>
      {before}{' '}
      <Link to={inShownTenant(PROJECTS_PATH)} className={linkClassName}>
        {t('projectsLink')}
      </Link>
    </>
  );
};

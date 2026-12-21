import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button } from '@tillerly/ui/atoms/button';
import { Notice } from '@tillerly/ui/molecules/Notice';
import { unconfiguredOf, type UnconfiguredGroup } from '../project-tickets';
import { UNCONFIGURED_NOTICE } from '../unconfigured-notice';
import type { ProjectTicketsView } from '@tillerly/contracts/builder/project-tickets/project-tickets.types';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// Where what is missing is set: Settings › Projects or Connectors.
const FixLink = ({ group }: { group: UnconfiguredGroup }) => {
  const { t } = useTranslation('builder');
  const { action, to } = UNCONFIGURED_NOTICE[group.reason];
  return (
    <Button asChild variant="outline" size="sm">
      <Link to={inShownTenant(to)}>{t(action)}</Link>
    </Button>
  );
};

// What Start Workflow could not read, above its list: the sites that did not answer, each with why —
// their tickets are missing —, then the enabled projects not read, one notice per reason, and per field
// of their tracker when its sentence names it.
export const StartNotices = ({ view }: { view: ProjectTicketsView }) => {
  const { t } = useTranslation('builder');
  return (
    <>
      {view.failures.map((failure) => (
        <Notice
          key={`${failure.tracker} ${failure.siteUrl}`}
          level="error"
          title={t('panel.failed', { site: failure.siteUrl })}
        >
          {failure.message}
        </Notice>
      ))}
      {unconfiguredOf(view).map((group) => (
        <Notice
          key={`${group.reason} ${group.word ?? ''}`}
          title={t(UNCONFIGURED_NOTICE[group.reason].title, {
            names: group.names,
            count: group.count,
            field: group.word === null ? '' : t(`panel.ticketsKey.${group.word}`),
          })}
          action={<FixLink group={group} />}
        />
      ))}
    </>
  );
};

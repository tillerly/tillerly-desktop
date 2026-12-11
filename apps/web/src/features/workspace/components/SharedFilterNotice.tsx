import { useTranslation } from 'react-i18next';
import { Notice } from '@tillerly/ui/molecules/Notice';
import { list } from '@tillerly/ui/lib/format/format';
import { sharedWithOf, type TicketFilterRef } from '../shared-filter';
import type { ProjectView } from '@tillerly/contracts/projects/projects.types';

interface SharedFilterNoticeProps {
  filter: TicketFilterRef;
  projects: readonly ProjectView[];
}

// A filter without a label that reads the tickets of other enabled projects, said while it is
// typed: which projects, and what to add. Nothing when it reads only its own.
export const SharedFilterNotice = ({ filter, projects }: SharedFilterNoticeProps) => {
  const { t } = useTranslation('workspace');
  const names = sharedWithOf(filter, projects);
  if (names.length === 0) {
    return null;
  }
  return (
    <Notice title={t('configure.readsOthers.title')}>
      {t('configure.readsOthers.description', {
        projectKey: filter.projectKey.trim(),
        names: list(names),
      })}
    </Notice>
  );
};

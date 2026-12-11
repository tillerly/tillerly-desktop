import { useTranslation } from 'react-i18next';
import { EmptyState } from '@tillerly/ui/molecules/EmptyState';
import { Async } from '@tillerly/ui/organisms/Async';
import { Page } from '@tillerly/ui/templates/Page';
import { NewOrganizationButton } from './components/NewOrganizationButton';
import { OrganizationsTable } from './components/OrganizationsTable';
import { useOrganizations } from './queries';

// The control panel's home: every organization of the platform, counted, and New organization.
export const OrganizationsPage = () => {
  const { t } = useTranslation('platform');
  const organizations = useOrganizations();
  return (
    <Page
      title={t('organizations.title')}
      description={t('organizations.description')}
      actions={<NewOrganizationButton />}
    >
      <Async
        query={organizations}
        isEmpty={(list) => list.length === 0}
        empty={<EmptyState>{t('organizations.empty')}</EmptyState>}
      >
        {(list) => <OrganizationsTable organizations={list} />}
      </Async>
    </Page>
  );
};

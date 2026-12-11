import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import { ResolverLimitRow } from '@/features/actors';
import { organizationNameOf, useMe } from '@/features/members';
import { Async } from '@tillerly/ui/organisms/Async';
import { Page } from '@tillerly/ui/templates/Page';
import { TENANT_ROUTE_PARAM } from '@tillerly/contracts/tenants/tenants.constants';
import { LogRetentionRow } from './components/LogRetentionRow';
import { pageWordsOf } from './page-words';
import type { MeView } from '@tillerly/contracts/members/members.types';

// The page, under the organization's name — "Personal settings" in a person's own tenant —: its
// setting rows, saved as they change, with no detail pane.
const Organization = ({ me }: { me: MeView }) => {
  const { t } = useTranslation('organizationSettings');
  const words = pageWordsOf(me, useParams()[TENANT_ROUTE_PARAM]);
  return (
    <Page
      title={t(words.title)}
      description={t(words.description, { organization: organizationNameOf(me) })}
    >
      <div className="flex flex-col">
        <LogRetentionRow />
        <ResolverLimitRow />
      </div>
    </Page>
  );
};

// Settings › Organization (D119): what holds for everyone in the organization — how long the
// sessions' logs are kept, which every member sees and an organization admin changes; and the most
// tickets a member works at once, an admin's alone (D72).
export const OrganizationSettingsPage = () => {
  const me = useMe();
  return <Async query={me}>{(viewer) => <Organization me={viewer} />}</Async>;
};

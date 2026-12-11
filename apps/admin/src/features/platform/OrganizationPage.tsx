import type { PlatformOrganizationRegistry } from '@tillerly/contracts/platform/platform.types';
import { useTranslation } from 'react-i18next';
import { Trail } from '@tillerly/ui/molecules/Trail';
import { Async } from '@tillerly/ui/organisms/Async';
import { Page } from '@tillerly/ui/templates/Page';
import { count, date } from '@tillerly/ui/lib/format/format';
import { InviteIntoOrganizationButton } from './components/InviteIntoOrganizationButton';
import { PeopleTable } from './components/PeopleTable';
import { RegistryInvitations } from './components/RegistryInvitations';
import { RegistrySection } from './components/RegistrySection';
import { TeamsTable } from './components/TeamsTable';
import { registryCrumbs } from './crumbs';
import { useOrganizationRegistry } from './queries';

// The registry, once read: the organization's people, teams and open invitations (D35), each
// under its label and its count.
const RegistrySections = ({ registry }: { registry: PlatformOrganizationRegistry }) => {
  const { t } = useTranslation('platform');
  return (
    <>
      <RegistrySection title={t('registry.people.title')} count={count(registry.people.length)}>
        <PeopleTable organizationId={registry.id} people={registry.people} />
      </RegistrySection>
      <RegistrySection title={t('registry.teams.title')} count={count(registry.teams.length)}>
        <TeamsTable teams={registry.teams} />
      </RegistrySection>
      <RegistrySection
        title={t('registry.invitations.title')}
        count={count(registry.invitations.length)}
      >
        <RegistryInvitations organizationId={registry.id} invitations={registry.invitations} />
      </RegistrySection>
    </>
  );
};

// An organization of the platform, by the id of its route. Its title is the way to it,
// Organizations / Acme, there before the registry is read and after the API refused it — an
// organization that is not there —, so the way back is always offered; when it was made and Invite
// come with the registry.
export const OrganizationPage = ({ organizationId }: { organizationId: string }) => {
  const { t } = useTranslation('platform');
  const registry = useOrganizationRegistry(organizationId);
  const read = registry.data;
  return (
    <Page
      title={<Trail crumbs={registryCrumbs()}>{read?.name}</Trail>}
      description={read && t('registry.description', { date: date(read.createdAt) })}
      actions={
        read && <InviteIntoOrganizationButton organizationId={read.id} people={read.people} />
      }
    >
      <Async query={registry}>{(shown) => <RegistrySections registry={shown} />}</Async>
    </Page>
  );
};

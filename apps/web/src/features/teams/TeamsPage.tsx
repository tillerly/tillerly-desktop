import { useTranslation } from 'react-i18next';
import { useMe, useMembers } from '@/features/members';
import { Async } from '@tillerly/ui/organisms/Async';
import { PanesAsync } from '@tillerly/ui/organisms/PanesAsync';
import { Page } from '@tillerly/ui/templates/Page';
import { TeamsPanes } from './components/TeamsPanes';

// Settings › Teams (D53, D147): who is in which team, with which role, what they are doing, and who
// is still to join; the member of the URL beside them. Until the members are first read — or when
// that failed — the page says so under its title.
export const TeamsPage = ({ memberId }: { memberId: string | null }) => {
  const { t } = useTranslation('teams');
  const me = useMe();
  const members = useMembers();
  if (members.data === undefined) {
    return (
      <Page title={t('page.title')}>
        <Async query={members}>{() => null}</Async>
      </Page>
    );
  }
  return (
    <Async query={me}>
      {(viewer) => (
        <PanesAsync query={members}>
          {(list) => <TeamsPanes me={viewer} members={list} memberId={memberId} />}
        </PanesAsync>
      )}
    </Async>
  );
};

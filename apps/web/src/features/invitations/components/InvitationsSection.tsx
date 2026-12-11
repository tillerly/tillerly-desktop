import type { UseQueryResult } from '@tanstack/react-query';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { mayInvite } from '@/features/members';
import { EmptyState } from '@tillerly/ui/molecules/EmptyState';
import { Async } from '@tillerly/ui/organisms/Async';
import { useInvitations } from '../queries';
import { InvitationItem } from './InvitationItem';
import { InviteInline } from './InviteInline';
import type { MeView } from '@tillerly/contracts/members/members.types';
import type { TeamView } from '@tillerly/contracts/teams/teams.types';

// How many are pending, once read.
const PendingCount = ({ size }: { size: number | undefined }) => {
  const { t } = useTranslation('invitations');
  if (size === undefined) {
    return null;
  }
  return <span className="text-text-3"> · {t('invitations.pending', { count: size })}</span>;
};

// The form, to whom may invite (D42, D50): an organization admin, or a team's admin.
const InviteForm = ({ me, teams }: { me: MeView; teams: UseQueryResult<TeamView[]> }) => {
  if (!mayInvite(me)) {
    return null;
  }
  return <Async query={teams}>{(list) => <InviteInline me={me} teams={list} />}</Async>;
};

interface InvitationsSectionProps {
  me: MeView;
  // The organization's teams, as the page that shows the section reads them.
  teams: UseQueryResult<TeamView[]>;
}

// The open invitations the viewer may see (D42) — all of them to an organization admin, their teams'
// to a team admin —, then the form that makes one, and that no email is sent (D43).
export const InvitationsSection = ({ me, teams }: InvitationsSectionProps) => {
  const { t } = useTranslation('invitations');
  const headingId = useId();
  const invitations = useInvitations();
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <h2 id={headingId} className="px-2 text-xs font-medium text-text-3">
        {t('invitations.title')}
        <PendingCount size={invitations.data?.length} />
      </h2>
      <Async
        query={invitations}
        isEmpty={(list) => list.length === 0}
        empty={<EmptyState>{t('invitations.empty')}</EmptyState>}
      >
        {(list) => (
          <ul className="flex flex-col border-t border-row-border">
            {list.map((invitation) => (
              <InvitationItem key={invitation.id} invitation={invitation} />
            ))}
          </ul>
        )}
      </Async>
      <InviteForm me={me} teams={teams} />
      <p className="px-2 text-xs text-text-3">{t('invitations.footnote')}</p>
    </section>
  );
};

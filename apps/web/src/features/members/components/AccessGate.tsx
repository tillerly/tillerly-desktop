import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button } from '@tillerly/ui/atoms/button';
import { errorSentence } from '@/lib/http/error-sentence';
import { EmptyState } from '@tillerly/ui/molecules/EmptyState';
import { AuthSplit } from '@tillerly/ui/templates/AuthSplit';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// What stands for the dashboard when a person may not reach it (D51): a page for a person of no
// organization yet, one when who is asking could not be read, and a notice for a member of no team
// on a page of the work.
//
// A person of no organization yet (D51): the dashboard has nothing for them but their invitation's
// link, so no sidebar either — only the way out the shell gives (signing out, D115), on the two halves
// of Sign in.
export const NoOrganizationPage = ({ children }: { children?: ReactNode }) => {
  const { t } = useTranslation('members');
  return (
    <AuthSplit title={t('gate.noOrganizationTitle')} description={t('gate.noOrganization')}>
      {children}
    </AuthSplit>
  );
};

// Who is asking could not be read (GET /api/me): no page can tell the viewer's work from a
// colleague's, so none is shown — what failed, and a way to read it again, on the two halves of Sign
// in. The shell also reads it again on its own cadence.
export const MeNotReadPage = ({ error, onRetry }: { error: unknown; onRetry: () => void }) => {
  const { t } = useTranslation('members');
  return (
    <AuthSplit title={t('gate.notReadTitle')} description={errorSentence(error)}>
      <Button className="w-full" variant="outline" onClick={onRetry}>
        {t('gate.retry')}
      </Button>
    </AuthSplit>
  );
};

// A member of no team (D51), on a page of the work: what to ask, and where the teams are. It
// stands for the page, so it carries the page's heading.
export const NoTeamNotice = ({ teamsPath }: { teamsPath: string }) => {
  const { t } = useTranslation('members');
  return (
    <section aria-labelledby="no-team-title" className="flex flex-col gap-2">
      <h1 id="no-team-title" className="sr-only">
        {t('gate.noTeamTitle')}
      </h1>
      <EmptyState
        title={t('gate.noTeamTitle')}
        action={
          <Button asChild variant="outline">
            <Link to={inShownTenant(teamsPath)}>{t('gate.toTeams')}</Link>
          </Button>
        }
      >
        {t('gate.noTeam')}
      </EmptyState>
    </section>
  );
};

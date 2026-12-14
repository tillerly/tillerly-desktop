import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useIsMine } from '@/features/members';
import { runPath } from '@/lib/pages/paths/runs';
import { useProjects } from '@/features/workspace';
import { FactRows } from '@tillerly/ui/molecules/FactRows';
import { linkClassName } from '@tillerly/ui/molecules/Link';
import { bugsLineOf, triageFactsOf, triageWhenOf } from '../past-triages';
import { DeleteTriage } from './DeleteTriage';
import { TriageBugs } from './TriageBugs';
import type { TriageRunView } from '@tillerly/contracts/runs/views/views.types';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// The triage chosen: when and how it started, its project; the bugs it filed, each with Start
// Workflow; its facts; its session, and Delete.
export const TriageDetail = ({ triage }: { triage: TriageRunView }) => {
  const { t } = useTranslation('triage');
  const projects = useProjects();
  const mine = useIsMine()(triage.owner);
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <p className="text-xs text-text-3">{triageWhenOf(triage)}</p>
        <h2 className="text-lg font-semibold tracking-tight break-words">
          {t('detail.title', { name: triage.projectName ?? '' })}
        </h2>
      </div>
      <section aria-label={bugsLineOf(triage, projects.data)} className="flex flex-col gap-2">
        <h3 className="text-xs text-text-3">{bugsLineOf(triage, projects.data)}</h3>
        <TriageBugs triage={triage} />
      </section>
      <FactRows facts={triageFactsOf(triage, mine)} />
      <div className="flex items-start justify-between gap-4">
        <Link to={inShownTenant(runPath(triage.id))} className={linkClassName}>
          {t('detail.openRun')}
        </Link>
        <DeleteTriage triage={triage} />
      </div>
    </div>
  );
};

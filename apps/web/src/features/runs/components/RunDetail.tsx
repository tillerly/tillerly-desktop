import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useIsMine } from '@/features/members';
import { RunPermissionRequests } from '@/features/permission-requests';
import { FactRows } from '@tillerly/ui/molecules/FactRows';
import { linkClassName } from '@tillerly/ui/molecules/Link';
import { ownerFactsOf, promptFactOf, runFactsOf, type PromptFact } from '../run-facts';
import { summaryMissingOf } from '../run-sandbox';
import { isActive } from '../run-status';
import { WhyItStopped } from './WhyItStopped';
import { DeniedToolsNotice } from './DeniedToolsNotice';
import { DestinationsTable } from './DestinationsTable';
import { RefusedFolders } from './RefusedFolders';
import type { RunDetailView } from '@tillerly/contracts/runs/views/views.types';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// The prompt it ran: a link to the version, else its words alone.
const PromptValue = ({ fact }: { fact: PromptFact }) => {
  if (fact.to === null) {
    return <>{fact.text}</>;
  }
  return (
    <Link to={inShownTenant(fact.to)} className={linkClassName}>
      {fact.text}
    </Link>
  );
};

// A colleague's session names its owner first: only they stop it (D69).
const RunFacts = ({ run }: { run: RunDetailView }) => {
  const mine = useIsMine()(run.owner);
  const prompt = <PromptValue fact={promptFactOf(run)} />;
  return <FactRows facts={ownerFactsOf(run.owner, mine).concat(runFactsOf(run, mine, prompt))} />;
};

// The hosts its commands asked to reach (D133), never what they sent; until its Runner sent its
// sandbox's summary, or if it never did, why there are none. Nothing for an actor that runs no command.
const Destinations = ({ run }: { run: RunDetailView }) => {
  const { t } = useTranslation('runs');
  if (!run.sandboxed) {
    return null;
  }
  return (
    <section aria-labelledby="run-destinations" className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="run-destinations" className="text-sm font-medium">
          {t('detail.destinations')}
        </h2>
        <span className="text-xs text-text-3">{t('detail.hostsLogged')}</span>
      </div>
      <DestinationsOf run={run} />
    </section>
  );
};

// Past the 500 a session keeps, the destinations only counted.
const OthersNotKept = ({ count }: { count: number }) => {
  const { t } = useTranslation('runs');
  if (count === 0) {
    return null;
  }
  return <p className="text-xs text-text-3">{t('sandbox.othersHint', { count })}</p>;
};

const DestinationsOf = ({ run }: { run: RunDetailView }) => {
  const { t } = useTranslation('runs');
  if (run.sandbox === null) {
    return <p className="text-sm text-text-3">{t(summaryMissingOf(run))}</p>;
  }
  return (
    <>
      <DestinationsTable sandbox={run.sandbox} />
      <OthersNotKept count={run.sandbox.otherDestinations} />
    </>
  );
};

// The harness's last message of the session, as it wrote it.
const FinalReport = ({ summary }: { summary: string | null }) => {
  const { t } = useTranslation('runs');
  if (!summary) {
    return null;
  }
  return (
    <section aria-labelledby="run-report" className="flex flex-col gap-2">
      <h2 id="run-report" className="text-sm font-medium">
        {t('report.title')}
      </h2>
      <pre className="font-sans text-sm whitespace-pre-wrap">{summary}</pre>
    </section>
  );
};

// A colleague's folders are theirs to allow.
const OwnRefusedFolders = ({ run }: { run: RunDetailView }) => {
  const mine = useIsMine()(run.owner);
  if (!mine) {
    return null;
  }
  return <RefusedFolders run={run} />;
};

// The detail pane of a session's page (06-run): its facts, its destinations, the tools and the folders it
// was refused, what it asked its member (D154), its final report, and why it stopped (D159).
export const RunDetail = ({ run }: { run: RunDetailView }) => (
  <div className="flex flex-col gap-6 p-6">
    <RunFacts run={run} />
    <Destinations run={run} />
    <DeniedToolsNotice denials={run.permissionDenials} />
    <OwnRefusedFolders run={run} />
    <RunPermissionRequests runId={run.id} live={isActive(run.status)} />
    <FinalReport summary={run.summary} />
    <WhyItStopped stop={run.stop} />
  </div>
);

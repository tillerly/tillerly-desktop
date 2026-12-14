import { ArrowRightIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useRun } from '@/features/runs';
import { runPath } from '@/lib/pages/paths/runs';
import { cn } from '@tillerly/ui/lib/utils';
import { linkClassName } from '@tillerly/ui/molecules/Link';
import { Async } from '@tillerly/ui/organisms/Async';
import { STEP_LABEL } from '../labels';
import { runFactsOf } from '../ticket-facts';
import { BuilderFacts } from './BuilderFacts';
import type { BuilderStepView } from '@tillerly/contracts/builder/builder.types';
import { inShownTenant } from '@/lib/pages/tenant-paths';

const SessionFacts = ({ runId }: { runId: string }) => {
  const { t } = useTranslation('builder');
  const run = useRun(runId);
  return (
    <Async query={run}>
      {(data) => (
        <div className="flex flex-col gap-3">
          <BuilderFacts facts={runFactsOf(data)} />
          <Link
            to={inShownTenant(runPath(runId))}
            className={cn(linkClassName, 'inline-flex items-center gap-1 self-end text-sm')}
          >
            {t('stream.run')}
            <ArrowRightIcon className="size-3.5" />
          </Link>
        </div>
      )}
    </Async>
  );
};

// The session of the Step chosen on the rail: who ran it, how it went, what it cost, its sandbox.
export const RunTab = ({ step }: { step: BuilderStepView | null }) => {
  const { t } = useTranslation('builder');
  if (step === null) {
    return <p className="text-sm text-text-3">{t('stream.none')}</p>;
  }
  const runId = step.detail.runId;
  if (runId === undefined) {
    return (
      <p className="text-sm text-text-3">
        {t('detail.run.none', { step: t(STEP_LABEL[step.step]) })}
      </p>
    );
  }
  return <SessionFacts key={runId} runId={runId} />;
};

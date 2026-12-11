import { useTranslation } from 'react-i18next';
import { AdrDrafts } from './AdrDrafts';
import { DomainTerms } from './DomainTerms';
import type { PlanDetailView } from '@tillerly/contracts/plans/plans.types';

// The Docs tab: the ADR drafts, then the domain terms, each under its heading.
export const PlanDocs = ({ plan }: { plan: PlanDetailView }) => {
  const { t } = useTranslation('plans');
  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="plan-adrs" className="flex flex-col gap-2">
        <h3 id="plan-adrs" className="text-xs font-medium text-text-3">
          {t('docs.adrs')}
        </h3>
        <AdrDrafts plan={plan} />
      </section>
      <section aria-labelledby="plan-terms" className="flex flex-col gap-2">
        <h3 id="plan-terms" className="text-xs font-medium text-text-3">
          {t('docs.terms')}
        </h3>
        <DomainTerms plan={plan} />
      </section>
    </div>
  );
};

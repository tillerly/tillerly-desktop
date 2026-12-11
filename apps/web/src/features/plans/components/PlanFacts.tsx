import { useTranslation } from 'react-i18next';
import { Fact } from '@tillerly/ui/molecules/Fact';
import { FactList } from '@tillerly/ui/molecules/FactList';
import { EpicMention } from './EpicMention';
import { MarkdownBox } from './MarkdownBox';
import { RepositoryNames } from './RepositoryNames';
import type { PlanDetailView } from '@tillerly/contracts/plans/plans.types';

// The agreed design, rendered; until there is one, that it is still to be agreed.
const AgreedSummary = ({ summary }: { summary: string | null }) => {
  const { t } = useTranslation('plans');
  if (!summary) {
    return <p className="text-sm text-muted-foreground">{t('planFacts.noSummary')}</p>;
  }
  return <MarkdownBox text={summary} />;
};

// The Plan tab of a colleague's plan: what the plan says, read from the plan itself —
// never a form, and never the viewer's own repositories.
export const PlanFacts = ({ plan }: { plan: PlanDetailView }) => {
  const { t } = useTranslation('plans');
  return (
    <div className="flex flex-col gap-4">
      <FactList>
        <Fact label={t('planForm.title')} value={plan.title} />
        <Fact label={t('epic.label')} value={<EpicMention plan={plan} />} />
        <Fact
          label={t('planForm.repositories')}
          value={<RepositoryNames repositories={plan.repositories} />}
        />
        <Fact
          label={t('publishIn.label')}
          value={plan.publishesIn?.projectName ?? t('planFacts.noDocumentation')}
        />
      </FactList>
      <section aria-labelledby="plan-facts-summary" className="flex flex-col gap-2">
        <h2 id="plan-facts-summary" className="text-sm font-medium">
          {t('planForm.summary')}
        </h2>
        <AgreedSummary summary={plan.summary} />
      </section>
    </div>
  );
};

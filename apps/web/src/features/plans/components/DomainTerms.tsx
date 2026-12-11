import { useTranslation } from 'react-i18next';
import { useIsMine } from '@/features/members';
import { FieldDescription } from '@tillerly/ui/atoms/field';
import { draftsEditable } from '../drafts';
import { NewTermForm } from './NewTermForm';
import { TermCard } from './TermCard';
import type { PlanDetailView } from '@tillerly/contracts/plans/plans.types';

// The Domain tab: the terms of the ubiquitous language this plan adds, and the form of a new one.
export const DomainTerms = ({ plan }: { plan: PlanDetailView }) => {
  const { t } = useTranslation('plans');
  const mine = useIsMine()(plan.owner);
  return (
    <div className="flex flex-col gap-3">
      <FieldDescription>{t('terms.guidance')}</FieldDescription>
      {plan.domainTermDrafts.map((term) => (
        <TermCard key={term.id} plan={plan} term={term} />
      ))}
      <NewTermForm planId={plan.id} shown={draftsEditable(plan, mine)} />
    </div>
  );
};

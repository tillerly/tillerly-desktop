import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useIsMine } from '@/features/members';
import { FieldDescription } from '@tillerly/ui/atoms/field';
import { draftsEditable } from '../drafts';
import { AdrCard } from './AdrCard';
import { AdrForm } from './AdrForm';
import { DraftAdder } from './DraftAdder';
import type { PlanDetailView } from '@tillerly/contracts/plans/plans.types';

// The ADRs tab: when an ADR is worth writing, one card per ADR draft, and the form of a new one.
export const AdrDrafts = ({ plan }: { plan: PlanDetailView }) => {
  const { t } = useTranslation('plans');
  const mine = useIsMine()(plan.owner);
  const [adding, setAdding] = useState(false);
  return (
    <div className="flex flex-col gap-3">
      <FieldDescription>{t('adrs.guidance')}</FieldDescription>
      {plan.adrDrafts.map((adr) => (
        <AdrCard key={adr.id} plan={plan} adr={adr} />
      ))}
      <DraftAdder
        label={t('adrs.add')}
        adding={adding}
        shown={draftsEditable(plan, mine)}
        onAdd={() => setAdding(true)}
      >
        <AdrForm planId={plan.id} onDone={() => setAdding(false)} />
      </DraftAdder>
    </div>
  );
};

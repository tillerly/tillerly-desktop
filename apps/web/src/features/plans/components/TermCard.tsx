import { useState } from 'react';
import { useSwapFocus } from '@tillerly/ui/lib/focus/use-swap-focus';
import { useIsMine } from '@/features/members';
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@tillerly/ui/atoms/card';
import { termActionsShown, termBadgeOf } from '../drafts';
import { DeleteTermButton } from './DeleteTermButton';
import { EditDraftButton } from './EditDraftButton';
import { LabelBadge } from './LabelBadge';
import { PublishError } from './PublishError';
import { TermDefinitionForm } from './TermDefinitionForm';
import type { PlanDetailView, PlanDomainTermView } from '@tillerly/contracts/plans/plans.types';

interface TermDefinitionProps {
  planId: string;
  term: PlanDomainTermView;
  editing: boolean;
  onDone: () => void;
}

const TermDefinition = ({ planId, term, editing, onDone }: TermDefinitionProps) => {
  if (editing) {
    return <TermDefinitionForm planId={planId} term={term} onDone={onDone} />;
  }
  return <p className="text-sm">{term.definition}</p>;
};

interface TermActionsProps {
  shown: boolean;
  planId: string;
  termId: string;
  term: string;
  onEdit: () => void;
}

const TermActions = ({ shown, planId, termId, term, onEdit }: TermActionsProps) => {
  if (!shown) {
    return null;
  }
  return (
    <div className="flex gap-1">
      <EditDraftButton shown onClick={onEdit} />
      <DeleteTermButton planId={planId} termId={termId} term={term} />
    </div>
  );
};

// One domain term: where it is, its definition (edited in place), what the publisher recorded, and
// its actions while it is a draft. Edit moves the focus into its definition's form, and back to Edit
// once it closes (useSwapFocus, D230): edited in place, the card holds both.
export const TermCard = ({ plan, term }: { plan: PlanDetailView; term: PlanDomainTermView }) => {
  const [editing, setEditing] = useState(false);
  const mine = useIsMine()(plan.owner);
  const card = useSwapFocus<HTMLDivElement>(editing);
  return (
    <Card ref={card} size="sm">
      <CardHeader>
        <CardTitle>{term.term}</CardTitle>
        <CardAction>
          <LabelBadge badge={termBadgeOf(term)} />
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <TermDefinition
          planId={plan.id}
          term={term}
          editing={editing}
          onDone={() => setEditing(false)}
        />
        <PublishError error={term.publishError} />
        <TermActions
          shown={termActionsShown(plan, term, editing, mine)}
          planId={plan.id}
          termId={term.id}
          term={term.term}
          onEdit={() => setEditing(true)}
        />
      </CardContent>
    </Card>
  );
};

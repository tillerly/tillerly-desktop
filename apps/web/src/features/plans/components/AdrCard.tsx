import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useIsMine } from '@/features/members';
import { Badge } from '@tillerly/ui/atoms/badge';
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@tillerly/ui/atoms/card';
import { ExternalLink } from '@tillerly/ui/molecules/Link';
import { SwapFocus } from '@tillerly/ui/molecules/SwapFocus';
import { Section } from '@tillerly/ui/organisms/Section';
import { adrEditable } from '../drafts';
import { DRAFT_BADGE } from '../labels';
import { AdrForm } from './AdrForm';
import { DeleteAdrButton } from './DeleteAdrButton';
import { DraftFormCard } from './DraftFormCard';
import { EditDraftButton } from './EditDraftButton';
import { LabelBadge } from './LabelBadge';
import { MarkdownBox } from './MarkdownBox';
import { PublishError } from './PublishError';
import type { PlanAdrView, PlanDetailView } from '@tillerly/contracts/plans/plans.types';

// Where an ADR is: its page in the documentation, or a draft.
const AdrPublication = ({ pageUrl }: { pageUrl: string | null }) => {
  const { t } = useTranslation('plans');
  if (pageUrl === null) {
    return <LabelBadge badge={DRAFT_BADGE} />;
  }
  return (
    <ExternalLink href={pageUrl} className="text-xs">
      {t('adrs.page')}
    </ExternalLink>
  );
};

interface AdrActionsProps {
  plan: PlanDetailView;
  adr: PlanAdrView;
  onEdit: () => void;
}

// A published ADR is changed in the documentation: only a draft has actions, while the plan is not publishing.
const AdrActions = ({ plan, adr, onEdit }: AdrActionsProps) => {
  const mine = useIsMine()(plan.owner);
  if (!adrEditable(plan, adr, mine)) {
    return null;
  }
  return (
    <div className="flex gap-1">
      <EditDraftButton shown onClick={onEdit} />
      <DeleteAdrButton planId={plan.id} adrId={adr.id} />
    </div>
  );
};

// One ADR draft: its title and publication, its tags, what the publisher recorded, its actions and
// its body on demand; or its form, in its place, the focus moving into it and back to Edit
// (SwapFocus, D230).
export const AdrCard = ({ plan, adr }: { plan: PlanDetailView; adr: PlanAdrView }) => {
  const [editing, setEditing] = useState(false);
  return (
    <SwapFocus
      swapped={editing}
      control={<AdrSummary plan={plan} adr={adr} onEdit={() => setEditing(true)} />}
      replacement={
        <DraftFormCard>
          <AdrForm planId={plan.id} adr={adr} onDone={() => setEditing(false)} />
        </DraftFormCard>
      }
    />
  );
};

// The ADR as a card: what it says, and its actions.
const AdrSummary = ({ plan, adr, onEdit }: AdrActionsProps) => {
  const { t } = useTranslation('plans');
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{adr.title}</CardTitle>
        <CardAction>
          <AdrPublication pageUrl={adr.pageUrl} />
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-1">
          {adr.tags.map((tag) => (
            <Badge key={tag} variant="outline">
              {tag}
            </Badge>
          ))}
        </div>
        <PublishError error={adr.publishError} />
        <AdrActions plan={plan} adr={adr} onEdit={onEdit} />
        <Section title={t('adrs.read')}>
          <MarkdownBox text={adr.body} />
        </Section>
      </CardContent>
    </Card>
  );
};

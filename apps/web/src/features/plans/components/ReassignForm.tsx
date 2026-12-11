import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { UI_NAMESPACE } from '@tillerly/ui/i18n/resources';
import { toast } from 'sonner';
import { useIsMine, useIsOrganizationAdmin } from '@/features/members';
import { list } from '@tillerly/ui/lib/format/format';
import { Button } from '@tillerly/ui/atoms/button';
import { DialogFooter } from '@tillerly/ui/atoms/dialog';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { Notice } from '@tillerly/ui/molecules/Notice';
import type { useReassignPlan } from '../queries';
import { chosenOf, movePartsOf, NO_ASSIGNEE_SENTENCE, noAssigneeReasonOf } from '../reassign';
import { AssigneeList } from './AssigneeList';
import type { PlanAssigneesView } from '@tillerly/contracts/reassign/reassign.types';
import type { OwnerView } from '@tillerly/contracts/tenancy/tenancy.types';

interface ReassignFormProps {
  planId: string;
  owner: OwnerView;
  view: PlanAssigneesView;
  // The dialog's write: it keeps the dialog open while it is sent.
  reassign: ReturnType<typeof useReassignPlan>;
  onDone: () => void;
}

interface AssigneeChoiceProps {
  view: PlanAssigneesView;
  owner: OwnerView;
  chosen: string | null;
  onChoose: (id: string) => void;
  sending: boolean;
}

// The plan's title and what moves with it.
const Moves = ({ view }: { view: PlanAssigneesView }) => {
  const { t } = useTranslation('plans');
  const parts = movePartsOf(view.moves).map(({ label, count }) => t(label, { count }));
  return (
    <div className="flex flex-col gap-0.5 text-sm">
      <span className="font-medium">{view.title}</span>
      <span className="text-muted-foreground">
        {parts.length > 0 ? list(parts) : t('reassign.nothingOpen')}
      </span>
    </div>
  );
};

// Nobody can take it: why, by who asks.
const NoAssignee = ({ owner }: { owner: OwnerView }) => {
  const { t } = useTranslation('plans');
  const reason = noAssigneeReasonOf({
    mine: useIsMine()(owner),
    organizationAdmin: useIsOrganizationAdmin(),
  });
  return (
    <p className="text-sm text-muted-foreground">
      {t(NO_ASSIGNEE_SENTENCE[reason], { name: owner.name })}
    </p>
  );
};

// Who it can go to: none while a session of it runs, nobody when no member is in a team the
// work goes through, else the members to choose from.
const AssigneeChoice = ({ view, owner, chosen, onChoose, sending }: AssigneeChoiceProps) => {
  const { t } = useTranslation('plans');
  if (view.running) {
    return <Notice title={t('reassign.running')} />;
  }
  if (view.assignees.length === 0) {
    return <NoAssignee owner={owner} />;
  }
  return (
    <AssigneeList
      assignees={view.assignees}
      chosen={chosen}
      onChoose={onChoose}
      disabled={sending}
    />
  );
};

// A refusal is said under the list, by ErrorNotice, from the write's own state.
const SAID_UNDER_THE_LIST = () => undefined;

// A member chosen, then confirmed: the plan moves with everything open of it, and the dialog closes.
// The toast is told once the write ends, whatever is still on screen: a plan reassigned may no longer
// be the viewer's to reassign, and what opened the dialog goes with it.
export const ReassignForm = ({ planId, owner, view, reassign, onDone }: ReassignFormProps) => {
  const { t } = useTranslation('plans');
  const { t: tc } = useTranslation(UI_NAMESPACE);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const chosen = chosenOf(view.assignees, chosenId);
  // Another member chosen — never while the Reassign is sent, the list being disabled: a refusal said
  // of the one before is no longer about them.
  const choose = (id: string) => {
    setChosenId(id);
    reassign.reset();
  };
  const confirm = () => {
    if (!chosen) {
      return;
    }
    void reassign.mutateAsync({ id: planId, body: { memberId: chosen.id } }).then(() => {
      toast.success(t('reassign.done', { name: chosen.name }));
      onDone();
    }, SAID_UNDER_THE_LIST);
  };
  return (
    <>
      <Moves view={view} />
      <AssigneeChoice
        view={view}
        owner={owner}
        chosen={chosen?.id ?? null}
        onChoose={choose}
        sending={reassign.isPending}
      />
      <Notice level="info" title={t('reassign.unpushed', { name: owner.name })} />
      <ErrorNotice error={reassign.error} />
      <DialogFooter>
        <Button variant="outline" disabled={reassign.isPending} onClick={onDone}>
          {tc('cancel')}
        </Button>
        <BusyButton busy={reassign.isPending} disabled={!chosen || view.running} onClick={confirm}>
          {chosen ? t('reassign.confirmTo', { name: chosen.name }) : t('reassign.confirm')}
        </BusyButton>
      </DialogFooter>
    </>
  );
};

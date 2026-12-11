import { useTranslation } from 'react-i18next';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@tillerly/ui/atoms/dialog';
import { Skeleton } from '@tillerly/ui/atoms/skeleton';
import { Async } from '@tillerly/ui/organisms/Async';
import { usePlanAssignees, useReassignPlan } from '../queries';
import { ReassignForm } from './ReassignForm';
import type { OwnerView } from '@tillerly/contracts/tenancy/tenancy.types';

interface ReassignDialogProps {
  planId: string;
  // Whose it is: their machine keeps what they did not push.
  owner: OwnerView;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // Where focus goes once it closes, when what opened it is gone: a menu's item.
  onCloseAutoFocus?: (event: Event) => void;
}

// While a Reassign is sent the dialog stays open: it cannot be taken back, and what the API answers is
// said in it.
const KEEP_OPEN = () => undefined;

// While who can take it is read: the plan's line and three members' rows, announced.
const AssigneesLoading = () => {
  const { t } = useTranslation('plans');
  return (
    <div role="status" aria-label={t('reassign.loading')} className="flex flex-col gap-2">
      <Skeleton className="h-5 w-2/3" />
      <Skeleton className="h-9 w-full" />
      <Skeleton className="h-9 w-full" />
      <Skeleton className="h-9 w-full" />
    </div>
  );
};

interface AssigneesProps {
  planId: string;
  owner: OwnerView;
  reassign: ReturnType<typeof useReassignPlan>;
  onDone: () => void;
}

// Who can take the plan, read while the dialog is open: it unmounts when it closes, and the answer
// goes with it (READ_ON_OPEN).
const Assignees = ({ planId, owner, reassign, onDone }: AssigneesProps) => {
  const assignees = usePlanAssignees(planId);
  return (
    <Async query={assignees} loading={<AssigneesLoading />}>
      {(view) => (
        <ReassignForm
          planId={planId}
          owner={owner}
          view={view}
          reassign={reassign}
          onDone={onDone}
        />
      )}
    </Async>
  );
};

// Reassign (D59): a plan, with everything open of it, to a member who can take it. Who can is read
// each time it opens; a member is chosen again each time, and what the API refused before is
// not said again.
export const ReassignDialog = ({
  planId,
  owner,
  open,
  onOpenChange,
  onCloseAutoFocus,
}: ReassignDialogProps) => {
  const { t } = useTranslation('plans');
  const reassign = useReassignPlan();
  const close = (next: boolean) => {
    reassign.reset();
    onOpenChange(next);
  };
  return (
    <Dialog open={open} onOpenChange={reassign.isPending ? KEEP_OPEN : close}>
      <DialogContent
        className="sm:max-w-lg"
        showCloseButton={!reassign.isPending}
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <DialogHeader>
          <DialogTitle>{t('reassign.title')}</DialogTitle>
          <DialogDescription>{t('reassign.description')}</DialogDescription>
        </DialogHeader>
        <Assignees planId={planId} owner={owner} reassign={reassign} onDone={() => close(false)} />
      </DialogContent>
    </Dialog>
  );
};

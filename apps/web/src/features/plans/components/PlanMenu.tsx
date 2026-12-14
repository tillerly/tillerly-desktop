import type { PlanDetailView } from '@tillerly/contracts/plans/plans.types';
import { EllipsisIcon } from 'lucide-react';
import { useRef, useState, type ComponentType, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { builderTicketPath } from '@/lib/pages/paths/builder';
import { useIsMine } from '@/features/members';
import { Button } from '@tillerly/ui/atoms/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@tillerly/ui/atoms/dropdown-menu';
import { ConfirmDialog } from '@tillerly/ui/molecules/ConfirmDialog';
import { errorSentence } from '@/lib/http/error-sentence';
import { PLANS_PATH } from '@/lib/pages/paths/plans';
import { isMenuEmpty, planMenuOf, type PlanRemoval } from '../plan-menu';
import { useDeletePlan } from '../queries';
import { ReassignDialog } from './ReassignDialog';
import { focusBackTo } from '@tillerly/ui/molecules/focus-back';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// What the menu opened: a dialog of its own, which has no trigger to return to.
type MenuDialog = 'reassign' | 'delete' | null;

interface DialogProps {
  plan: PlanDetailView;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocusTo: RefObject<HTMLButtonElement | null>;
}

// Delete, asked first: what goes and what stays. Deleted, the page leaves for the plans. The write
// outlives the page, so its toast follows its promise, not the unmounted mutation's callbacks.
const DeletePlanDialog = ({ plan, open, onOpenChange, returnFocusTo }: DialogProps) => {
  const { t } = useTranslation('plans');
  const navigate = useNavigate();
  const remove = useDeletePlan();
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      returnFocusTo={returnFocusTo}
      title={t('plan.delete.title')}
      description={t('plan.delete.description')}
      confirmLabel={t('plan.delete.confirm')}
      destructive
      onConfirm={() =>
        remove.mutateAsync(plan.id).then(
          () => {
            toast.success(t('plan.delete.deleted', { title: plan.title }));
            void navigate(inShownTenant(PLANS_PATH));
          },
          (error: unknown) => toast.error(errorSentence(error)),
        )
      }
    />
  );
};

interface RemovalProps {
  plan: PlanDetailView;
  onDelete: () => void;
}

const DeleteItem = ({ onDelete }: RemovalProps) => {
  const { t } = useTranslation('plans');
  return (
    <DropdownMenuItem variant="destructive" onSelect={onDelete}>
      {t('plan.delete.item')}
    </DropdownMenuItem>
  );
};

// The plan of a Builder ticket goes only with its cancel (PLAN_OF_A_BUILDER_TICKET): the way there.
const InBuilderItem = ({ plan }: RemovalProps) => {
  const { t } = useTranslation('plans');
  if (plan.builderTicket === null) {
    return null;
  }
  return (
    <DropdownMenuItem asChild>
      <Link to={inShownTenant(builderTicketPath(plan.builderTicket.id))}>
        {t('plan.delete.inBuilder', { key: plan.builderTicket.key })}
      </Link>
    </DropdownMenuItem>
  );
};

const NOTHING = () => null;

// The way to a plan's removal in the menu, by what it offers.
const REMOVAL_ITEM: Record<PlanRemoval, ComponentType<RemovalProps>> = {
  delete: DeleteItem,
  inBuilder: InBuilderItem,
  none: NOTHING,
};

// The rare actions of a plan, in the menu of its header: Reassign for whoever may, and
// Delete, its owner's only. No menu when neither is offered.
export const PlanMenu = ({ plan }: { plan: PlanDetailView }) => {
  const { t } = useTranslation('plans');
  const mine = useIsMine()(plan.owner);
  const [dialog, setDialog] = useState<MenuDialog>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const offered = planMenuOf(plan, mine);
  const Removal = REMOVAL_ITEM[offered.removal];
  if (isMenuEmpty(offered)) {
    return null;
  }
  const openChangeOf = (opened: MenuDialog) => (open: boolean) => setDialog(open ? opened : null);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button ref={trigger} variant="ghost" size="icon-sm" aria-label={t('plan.menu')}>
            <EllipsisIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-52">
          {offered.reassign && (
            <DropdownMenuItem onSelect={() => setDialog('reassign')}>
              {t('reassign.action')}
            </DropdownMenuItem>
          )}
          <Removal plan={plan} onDelete={() => setDialog('delete')} />
        </DropdownMenuContent>
      </DropdownMenu>
      <ReassignDialog
        planId={plan.id}
        owner={plan.owner}
        open={dialog === 'reassign'}
        onOpenChange={openChangeOf('reassign')}
        onCloseAutoFocus={focusBackTo(trigger)}
      />
      <DeletePlanDialog
        plan={plan}
        open={dialog === 'delete'}
        onOpenChange={openChangeOf('delete')}
        returnFocusTo={trigger}
      />
    </>
  );
};

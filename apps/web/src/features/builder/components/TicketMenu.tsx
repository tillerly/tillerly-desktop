import type { BuilderTicketView } from '@tillerly/contracts/builder/builder.types';
import { EllipsisIcon } from 'lucide-react';
import { useRef, useState, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { useIsMine } from '@/features/members';
import { ReassignDialog } from '@/features/plans';
import { Button } from '@tillerly/ui/atoms/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@tillerly/ui/atoms/dropdown-menu';
import { ConfirmDialog } from '@tillerly/ui/molecules/ConfirmDialog';
import { errorSentence } from '@/lib/http/error-sentence';
import { CANCEL_DESCRIPTION, REASSIGN_ACTION } from '../labels';
import { BUILDER_PATH } from '@/lib/pages/paths/builder';
import { useCancelBuilderTicket } from '../queries';
import { isCancellable, reassignedPlanOf } from '../ticket-list';
import { focusBackTo } from '@tillerly/ui/molecules/focus-back';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// What the menu opened: a dialog of its own, which has no trigger to return to.
type MenuDialog = 'reassign' | 'cancel' | null;

interface DialogProps {
  ticket: BuilderTicketView;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocusTo: RefObject<HTMLButtonElement | null>;
}

// Reassign, for whoever may: the ticket moves with its plan, as the item says.
const ReassignTicketDialog = ({ ticket, open, onOpenChange, returnFocusTo }: DialogProps) => {
  const planId = reassignedPlanOf(ticket);
  if (planId === null) {
    return null;
  }
  return (
    <ReassignDialog
      planId={planId}
      owner={ticket.owner}
      open={open}
      onOpenChange={onOpenChange}
      onCloseAutoFocus={focusBackTo(returnFocusTo)}
    />
  );
};

// Cancel, asked first: what stops and what is left, by how the ticket came in (D80). Cancelled, the
// page leaves for the Builder, which opens on the next ticket.
const CancelTicketDialog = ({ ticket, open, onOpenChange, returnFocusTo }: DialogProps) => {
  const { t } = useTranslation('builder');
  const navigate = useNavigate();
  const cancel = useCancelBuilderTicket();
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      returnFocusTo={returnFocusTo}
      title={t('actions.cancelTitle', { key: ticket.key })}
      description={t(CANCEL_DESCRIPTION[ticket.origin])}
      confirmLabel={t('actions.cancelConfirm')}
      dismissLabel={t('actions.keep')}
      destructive
      onConfirm={() =>
        cancel.mutate(ticket.id, {
          onSuccess: () => {
            toast.success(t('actions.cancelled', { key: ticket.key }));
            void navigate(inShownTenant(BUILDER_PATH));
          },
          onError: (error) => toast.error(errorSentence(error)),
        })
      }
    />
  );
};

// The rare actions of a Builder ticket, in the menu of its header: Reassign for whoever may,
// and Cancel until it is merged, its owner's only. No menu when neither is offered.
export const TicketMenu = ({ ticket }: { ticket: BuilderTicketView }) => {
  const { t } = useTranslation('builder');
  const mine = useIsMine()(ticket.owner);
  const [dialog, setDialog] = useState<MenuDialog>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const reassignable = reassignedPlanOf(ticket) !== null;
  const cancellable = isCancellable(ticket, mine);
  if (!reassignable && !cancellable) {
    return null;
  }
  const openChangeOf = (opened: MenuDialog) => (open: boolean) => setDialog(open ? opened : null);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            ref={trigger}
            variant="ghost"
            size="icon-sm"
            aria-label={t('actions.menu', { key: ticket.key })}
          >
            <EllipsisIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-52">
          {reassignable && (
            <DropdownMenuItem onSelect={() => setDialog('reassign')}>
              {t(REASSIGN_ACTION[ticket.origin])}
            </DropdownMenuItem>
          )}
          {cancellable && (
            <DropdownMenuItem variant="destructive" onSelect={() => setDialog('cancel')}>
              {t('actions.cancelItem')}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <ReassignTicketDialog
        ticket={ticket}
        open={dialog === 'reassign'}
        onOpenChange={openChangeOf('reassign')}
        returnFocusTo={trigger}
      />
      <CancelTicketDialog
        ticket={ticket}
        open={dialog === 'cancel'}
        onOpenChange={openChangeOf('cancel')}
        returnFocusTo={trigger}
      />
    </>
  );
};

import { EllipsisIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@tillerly/ui/atoms/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@tillerly/ui/atoms/dropdown-menu';
import { ConfirmDialog } from '@tillerly/ui/molecules/ConfirmDialog';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { statusCorrectionOf, TICKET_STATUS_OPTIONS } from '../form';
import { TICKET_STATUS } from '@/features/tickets';
import { useDeleteTicket, useTicket, useUpdateTicket } from '../queries';

interface TicketMenuProps {
  // The resolvers' ticket of a Builder ticket on Work's Your tickets.
  id: string;
  ticketKey: string;
}

// The rare actions on the resolvers' ticket, out of its row: correct its status when the agents got
// it wrong (sent at once), and stop tracking it, which asks first. Its status is read when the menu
// opens. The row owns both writes: a refusal is said under its menu.
export const TicketMenu = ({ id, ticketKey }: TicketMenuProps) => {
  const { t } = useTranslation(['delivery', 'tickets']);
  const [opened, setOpened] = useState(false);
  const ticket = useTicket(id, opened);
  const update = useUpdateTicket();
  const remove = useDeleteTicket();
  const [confirming, setConfirming] = useState(false);
  const menu = useRef<HTMLButtonElement>(null);
  return (
    <div className="flex shrink-0 flex-col items-end">
      <DropdownMenu onOpenChange={(open) => setOpened((was) => was || open)}>
        <DropdownMenuTrigger asChild>
          <Button
            ref={menu}
            variant="ghost"
            size="icon-sm"
            aria-label={t('tickets.menu.label', { key: ticketKey })}
          >
            <EllipsisIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuLabel>{t('tickets.menu.changeStatus')}</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={ticket.data?.status}
            onValueChange={(status) => update.mutate({ id, body: statusCorrectionOf(status) })}
          >
            {TICKET_STATUS_OPTIONS.map((status) => (
              <DropdownMenuRadioItem key={status} value={status} disabled={!ticket.data}>
                {t(`tickets:${TICKET_STATUS[status].label}`)}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => setConfirming(true)}>
            {t('tickets.menu.stopTracking')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmDialog
        returnFocusTo={menu}
        open={confirming}
        onOpenChange={setConfirming}
        title={t('tickets.remove.title', { key: ticketKey })}
        description={t('tickets.remove.description')}
        confirmLabel={t('tickets.remove.confirm')}
        destructive
        onConfirm={() => remove.mutate(id)}
      />
      <ErrorNotice error={ticket.error} />
      <ErrorNotice error={update.error} />
      <ErrorNotice error={remove.error} />
    </div>
  );
};

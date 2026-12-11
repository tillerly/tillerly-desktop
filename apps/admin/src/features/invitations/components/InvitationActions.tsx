import type { InvitationView } from '@tillerly/contracts/invitations/invitations.types';
import type { UseMutationResult } from '@tanstack/react-query';
import { CopyIcon, EllipsisIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@tillerly/ui/atoms/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@tillerly/ui/atoms/dropdown-menu';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ConfirmDialog } from '@tillerly/ui/molecules/ConfirmDialog';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';

// A write of one invitation, by its id: the row that owns it binds whatever else its route names.
type InvitationWrite = UseMutationResult<void, Error, string>;

interface InvitationActionsProps {
  invitation: InvitationView;
  // Its link read and copied (D43), and its revocation: the row's own mutations.
  copy: InvitationWrite;
  revoke: InvitationWrite;
}

// What is done with an open invitation: its link copied again (D43), and its revocation, which asks
// first. Each write's refusal is said beside it.
export const InvitationActions = ({ invitation, copy, revoke }: InvitationActionsProps) => {
  const { t } = useTranslation('invitations');
  const [confirming, setConfirming] = useState(false);
  const menu = useRef<HTMLButtonElement>(null);
  return (
    <>
      <BusyButton
        variant="outline"
        size="sm"
        busy={copy.isPending}
        onClick={() =>
          copy.mutate(invitation.id, {
            onSuccess: () => toast.success(t('invitations.copied')),
          })
        }
      >
        <CopyIcon data-icon="inline-start" />
        {t('invitations.copyLink')}
      </BusyButton>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            ref={menu}
            variant="ghost"
            size="icon-sm"
            aria-label={t('invitations.menu', { email: invitation.email })}
          >
            <EllipsisIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem variant="destructive" onSelect={() => setConfirming(true)}>
            {t('invitations.revoke')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        returnFocusTo={menu}
        title={t('invitations.revokeTitle', { email: invitation.email })}
        description={t('invitations.revokeDescription')}
        confirmLabel={t('invitations.revokeConfirm')}
        destructive
        onConfirm={() =>
          revoke.mutate(invitation.id, {
            onSuccess: () => toast.success(t('invitations.revoked')),
          })
        }
      />
      <ErrorNotice error={copy.error} />
      <ErrorNotice error={revoke.error} />
    </>
  );
};

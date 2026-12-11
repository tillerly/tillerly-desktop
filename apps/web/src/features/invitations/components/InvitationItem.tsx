import { CopyIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@tillerly/ui/atoms/button';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ConfirmDialog } from '@tillerly/ui/molecules/ConfirmDialog';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { invitationMetaOf } from '../form';
import { useCopyInvitationLink, useRevokeInvitation } from '../queries';
import type { InvitationView } from '@tillerly/contracts/invitations/invitations.types';

// An open invitation: whom, and under it into what, by whom, until when; its link copied again
// (D43), and its revocation, which asks first. The row owns both writes and says their refusals.
export const InvitationItem = ({ invitation }: { invitation: InvitationView }) => {
  const { t } = useTranslation('invitations');
  const copy = useCopyInvitationLink();
  const revoke = useRevokeInvitation();
  const [confirming, setConfirming] = useState(false);
  const revokeButton = useRef<HTMLButtonElement>(null);
  return (
    <li
      aria-label={invitation.email}
      className="flex flex-col gap-1.5 border-b border-row-border px-2 py-2.5"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="flex min-w-0 flex-[1_1_14rem] flex-col">
          <span className="truncate font-medium">{invitation.email}</span>
          <span className="text-xs text-text-3">{invitationMetaOf(invitation)}</span>
        </span>
        <BusyButton
          variant="outline"
          size="sm"
          busy={copy.isPending}
          aria-label={t('invitations.copyLinkOf', { email: invitation.email })}
          onClick={() =>
            copy.mutate(invitation.id, {
              onSuccess: () => toast.success(t('invitations.copied')),
            })
          }
        >
          <CopyIcon data-icon="inline-start" />
          {t('invitations.copyLink')}
        </BusyButton>
        <Button
          ref={revokeButton}
          variant="link"
          size="sm"
          className="px-0 text-text-2"
          aria-label={t('invitations.revokeLabel', { email: invitation.email })}
          onClick={() => setConfirming(true)}
        >
          {t('invitations.revoke')}
        </Button>
      </div>
      <ErrorNotice error={copy.error} />
      <ErrorNotice error={revoke.error} />
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        returnFocusTo={revokeButton}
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
    </li>
  );
};

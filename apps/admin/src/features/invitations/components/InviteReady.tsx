import type { CreatedInvitationView } from '@tillerly/contracts/invitations/invitations.types';
import { CopyIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@tillerly/ui/atoms/button';
import { DialogClose, DialogFooter } from '@tillerly/ui/atoms/dialog';
import { Input } from '@tillerly/ui/atoms/input';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { useCopyText } from '@/lib/clipboard/use-copy-text';

// The invitation just made: its link, to copy and send (D43), under the dialog's sentence saying to
// whom. No email is sent by the service.
export const InviteReady = ({ created }: { created: CreatedInvitationView }) => {
  const { t } = useTranslation('invitations');
  const copy = useCopyText();
  return (
    <div className="flex flex-col gap-4">
      <FormField label={t('invite.link')}>
        {(id) => (
          <Input
            id={id}
            readOnly
            value={created.url}
            className="font-mono text-xs"
            onFocus={(event) => event.target.select()}
          />
        )}
      </FormField>
      <ErrorNotice error={copy.error} />
      <DialogFooter>
        <DialogClose asChild>
          <Button variant="outline">{t('invite.done')}</Button>
        </DialogClose>
        <BusyButton
          busy={copy.isPending}
          onClick={() =>
            copy.mutate(created.url, { onSuccess: () => toast.success(t('invitations.copied')) })
          }
        >
          <CopyIcon data-icon="inline-start" />
          {t('invite.copy')}
        </BusyButton>
      </DialogFooter>
    </div>
  );
};

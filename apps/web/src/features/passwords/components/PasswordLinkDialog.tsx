import type { PasswordLinkView } from '@tillerly/contracts/password-links/password-links.types';
import type { MutationStatus } from '@tanstack/react-query';
import { CopyIcon } from 'lucide-react';
import type { ComponentType, RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@tillerly/ui/atoms/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@tillerly/ui/atoms/dialog';
import { Input } from '@tillerly/ui/atoms/input';
import { BusyButton } from '@tillerly/ui/molecules/BusyButton';
import { ErrorNotice } from '@tillerly/ui/molecules/ErrorNotice';
import { FormField } from '@tillerly/ui/molecules/FormField';
import { Loading } from '@tillerly/ui/molecules/Loading';
import { useCopyText } from '@/lib/clipboard/use-copy-text';
import { PASSWORD_LINK_HOURS } from '../form';
import type { PasswordLinkMaking } from '../password-link-making';
import { focusBackTo } from '@tillerly/ui/molecules/focus-back';

interface PasswordLinkDialogProps {
  name: string;
  // The making of the link, begun by the menu's item as it opened the dialog.
  link: PasswordLinkMaking;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // Where the focus goes back once it closes: the button of the menu its item was in.
  returnFocusTo: RefObject<HTMLElement | null>;
}

interface BodyProps {
  link: PasswordLinkMaking;
}

// The link made: to copy and send, now — only its hash is kept, so it is never shown again.
const Ready = ({ view }: { view: PasswordLinkView }) => {
  const { t } = useTranslation('passwords');
  const copy = useCopyText();
  return (
    <>
      <FormField label={t('memberLink.link')}>
        {(id) => (
          <Input
            id={id}
            readOnly
            value={view.url}
            className="font-mono text-xs"
            onFocus={(event) => event.target.select()}
          />
        )}
      </FormField>
      <ErrorNotice error={copy.error} />
      <DialogFooter>
        <DialogClose asChild>
          <Button variant="outline">{t('memberLink.done')}</Button>
        </DialogClose>
        <BusyButton
          busy={copy.isPending}
          onClick={() =>
            copy.mutate(view.url, { onSuccess: () => toast.success(t('memberLink.copied')) })
          }
        >
          <CopyIcon data-icon="inline-start" />
          {t('memberLink.copy')}
        </BusyButton>
      </DialogFooter>
    </>
  );
};

const Making = () => <Loading />;

const Refused = ({ link }: BodyProps) => {
  const { t } = useTranslation('passwords');
  return (
    <>
      <ErrorNotice error={link.error} />
      <DialogFooter>
        <DialogClose asChild>
          <Button variant="outline">{t('memberLink.done')}</Button>
        </DialogClose>
      </DialogFooter>
    </>
  );
};

const Made = ({ link }: BodyProps) => {
  if (!link.data) {
    return null;
  }
  return <Ready view={link.data} />;
};

// What the dialog shows at each moment of the making: idle only for the instant before it begins.
const BODY: Record<MutationStatus, ComponentType<BodyProps>> = {
  idle: Making,
  pending: Making,
  error: Refused,
  success: Made,
};

// A password link made for someone else — by an organization admin for a member, by a
// super admin for an organization's admin —: made as the item is chosen, then shown with the sentence
// that says what it does for them.
export const PasswordLinkDialog = ({
  name,
  link,
  open,
  onOpenChange,
  returnFocusTo,
}: PasswordLinkDialogProps) => {
  const { t } = useTranslation('passwords');
  const Body = BODY[link.status];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onCloseAutoFocus={focusBackTo(returnFocusTo)}>
        <DialogHeader>
          <DialogTitle>{t('memberLink.title', { name })}</DialogTitle>
          <DialogDescription>
            {t('memberLink.description', { name, count: PASSWORD_LINK_HOURS })}
          </DialogDescription>
        </DialogHeader>
        <Body link={link} />
      </DialogContent>
    </Dialog>
  );
};

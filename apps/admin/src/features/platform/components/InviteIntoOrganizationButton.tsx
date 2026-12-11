import type { CreatedInvitationView } from '@tillerly/contracts/invitations/invitations.types';
import type { PlatformPersonView } from '@tillerly/contracts/platform/platform.types';
import { UserPlusIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { INVITATION_DAYS, InviteReady } from '@/features/invitations';
import { Button } from '@tillerly/ui/atoms/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@tillerly/ui/atoms/dialog';
import { PlatformInviteForm } from './PlatformInviteForm';

interface InviteProps {
  organizationId: string;
  // Who the organization has: a new one's first invitation makes its admin.
  people: readonly PlatformPersonView[];
}

type InviteStepProps = InviteProps & { onCreated: (created: CreatedInvitationView) => void };

// The form, under what it asks.
const InviteStep = ({ organizationId, people, onCreated }: InviteStepProps) => {
  const { t } = useTranslation('platform');
  return (
    <>
      <DialogHeader>
        <DialogTitle>{t('invite.title')}</DialogTitle>
        <DialogDescription>{t('invite.description', { count: INVITATION_DAYS })}</DialogDescription>
      </DialogHeader>
      <PlatformInviteForm organizationId={organizationId} people={people} onCreated={onCreated} />
    </>
  );
};

// The link of the invitation it made, under whom to send it to (D43): no email is sent.
const ReadyStep = ({ created }: { created: CreatedInvitationView }) => {
  const { t } = useTranslation('platform');
  return (
    <>
      <DialogHeader>
        <DialogTitle>{t('invite.readyTitle')}</DialogTitle>
        <DialogDescription>
          {t('invite.readyDescription', {
            email: created.invitation.email,
            count: INVITATION_DAYS,
          })}
        </DialogDescription>
      </DialogHeader>
      <InviteReady created={created} />
    </>
  );
};

// The form until the invitation is made, then its link.
const InviteBody = ({
  created,
  organizationId,
  people,
  onCreated,
}: InviteStepProps & { created: CreatedInvitationView | null }) => {
  if (created !== null) {
    return <ReadyStep created={created} />;
  }
  return <InviteStep organizationId={organizationId} people={people} onCreated={onCreated} />;
};

// The primary action of an organization's registry: a person invited into it, as an admin or a
// member. The dialog opens on an empty form each time, and keeps what it shows while it closes.
export const InviteIntoOrganizationButton = ({ organizationId, people }: InviteProps) => {
  const { t } = useTranslation('platform');
  const [opened, setOpened] = useState(0);
  const [created, setCreated] = useState<CreatedInvitationView | null>(null);
  const reopen = () => {
    setOpened((count) => count + 1);
    setCreated(null);
  };
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button onClick={reopen}>
          <UserPlusIcon data-icon="inline-start" />
          {t('invite.action')}
        </Button>
      </DialogTrigger>
      <DialogContent key={opened} className="sm:max-w-md">
        <InviteBody
          organizationId={organizationId}
          people={people}
          created={created}
          onCreated={setCreated}
        />
      </DialogContent>
    </Dialog>
  );
};

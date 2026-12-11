import type { MeView, MemberView } from '@tillerly/contracts/members/members.types';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { mayDeactivate } from '@/features/members';
import { PasswordLinkDialog, useMakePasswordLink } from '@/features/passwords';
import { Button } from '@tillerly/ui/atoms/button';
import { DeactivateMemberDialog } from './DeactivateMemberDialog';
import { focusBackTo } from '@tillerly/ui/molecules/focus-back';

interface MemberActionsProps {
  me: MeView;
  member: MemberView;
}

// What an organization admin does with another member still there (D74, D115): a password link,
// made at once and shown once, and Deactivate, whose dialog reads first what keeps them. Each dialog
// gives the focus back to its button.
const AdminActions = ({ member }: { member: MemberView }) => {
  const { t } = useTranslation('teams');
  const passwordLink = useMakePasswordLink();
  const [linking, setLinking] = useState(false);
  const [deactivating, setDeactivating] = useState(false);
  const linkButton = useRef<HTMLButtonElement>(null);
  const deactivateButton = useRef<HTMLButtonElement>(null);
  return (
    <footer className="flex flex-col gap-2.5 border-t px-6 py-4">
      <div className="flex gap-2">
        <Button
          ref={linkButton}
          variant="outline"
          className="flex-1"
          onClick={() => {
            setLinking(true);
            passwordLink.mutate(member.id);
          }}
        >
          {t('member.passwordLink')}
        </Button>
        <Button
          ref={deactivateButton}
          variant="outline"
          className="flex-1 border-foreground"
          onClick={() => setDeactivating(true)}
        >
          {t('member.deactivate')}
        </Button>
      </div>
      <p className="text-xs text-text-3">{t('member.deactivateHint')}</p>
      <PasswordLinkDialog
        name={member.name}
        link={passwordLink}
        open={linking}
        onOpenChange={setLinking}
        returnFocusTo={linkButton}
      />
      <DeactivateMemberDialog
        member={member}
        open={deactivating}
        onOpenChange={setDeactivating}
        onCloseAutoFocus={focusBackTo(deactivateButton)}
      />
    </footer>
  );
};

// The detail's foot: an organization admin's, on another member still there; nothing for anyone
// else.
export const MemberActions = ({ me, member }: MemberActionsProps) => {
  if (!mayDeactivate(me, member)) {
    return null;
  }
  return <AdminActions member={member} />;
};

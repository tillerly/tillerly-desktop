import { useTranslation } from 'react-i18next';
import type { SignInView } from '@desktop/app/runner-app.interface';
import { Alert, AlertDescription } from '@tillerly/ui/atoms/alert';
import { Button } from '@tillerly/ui/atoms/button';
import { NOTICE_ACTION, NOTICE_CALL, NOTICE_LABEL, type NoticeAction } from './pairing';

// What the pairing says now that the application approves it by itself (D180): sign in first, the
// pairing under way, the person's sessions kept on their other machine, or a refusal — with the action
// each offers.
export const PairingNoticeLine = ({ signIn }: { signIn: SignInView }) => {
  const { t } = useTranslation();
  if (signIn.notice === null) {
    return null;
  }
  return (
    <Alert aria-live="polite">
      <AlertDescription className="flex items-center justify-between gap-3">
        <span>
          {t(`window.pairing.notice.${signIn.notice}`, {
            machine: signIn.otherMachine ?? '',
            reason: signIn.reason,
          })}
        </span>
        <NoticeButton action={NOTICE_ACTION[signIn.notice]} />
      </AlertDescription>
    </Alert>
  );
};

const NoticeButton = ({ action }: { action: NoticeAction | null }) => {
  const { t } = useTranslation();
  if (action === null) {
    return null;
  }
  return (
    <Button variant="outline" size="sm" onClick={() => void NOTICE_CALL[action]()}>
      {t(NOTICE_LABEL[action])}
    </Button>
  );
};

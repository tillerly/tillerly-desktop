import type { DesktopMachine } from '@tillerly/desktop/bridge/bridge.types';
import { useTranslation } from 'react-i18next';
import { actOnMachine } from '@/lib/desktop/desktop';
import { Button } from '@tillerly/ui/atoms/button';
import { Notice } from '@tillerly/ui/molecules/Notice';

// Sessions that wait for this machine's confirmation (D160), whose window the person may have closed: it
// opens again from here, in front (D220).
const ConfirmationNotice = ({
  confirmationsWaiting,
}: Pick<DesktopMachine, 'confirmationsWaiting'>) => {
  const { t } = useTranslation('machine');
  if (confirmationsWaiting === 0) {
    return null;
  }
  return (
    <Notice
      level="warning"
      title={t('confirmation.waiting', { count: confirmationsWaiting })}
      action={
        <Button size="sm" onClick={() => actOnMachine('open_confirmation')}>
          {t('confirmation.open')}
        </Button>
      }
    />
  );
};

// A command of the application that failed: what it said, and the one to try in a terminal, if any.
const FailureNotice = ({ failure }: Pick<DesktopMachine, 'failure'>) => {
  const { t } = useTranslation('machine');
  if (failure === null) {
    return null;
  }
  return (
    <Notice level="error" title={t('failure.title')}>
      <pre className="font-mono text-xs whitespace-pre-wrap">{failure.said}</pre>
      {failure.command && <code className="font-mono text-xs break-all">{failure.command}</code>}
    </Notice>
  );
};

// Where the pairing is, with another's control plane (D180): under way with its code, the person's sessions
// kept on their other machine, or refused and why.
const PairingNotice = ({ pairing }: Pick<DesktopMachine, 'pairing'>) => {
  const { t } = useTranslation('machine');
  if (pairing.notice === null) {
    return null;
  }
  return (
    <Notice
      level="info"
      title={t(`pairing.${pairing.notice}`, {
        machine: pairing.otherMachine ?? '',
        reason: pairing.reason ?? t('why.unanswered'),
      })}
    >
      {pairing.code && <span className="font-mono">{pairing.code}</span>}
    </Notice>
  );
};

// What the page warns of under the machine's state: sessions waiting for its confirmation, a command that
// failed, its pairing, and, where the machine has no keyring, why the person signs in again at each start
// (D180).
export const MachineNotices = ({ machine }: { machine: DesktopMachine }) => {
  const { t } = useTranslation('machine');
  return (
    <>
      <ConfirmationNotice confirmationsWaiting={machine.confirmationsWaiting} />
      <FailureNotice failure={machine.failure} />
      <PairingNotice pairing={machine.pairing} />
      {machine.keeping === 'memory' && <Notice level="info" title={t('keeping')} />}
    </>
  );
};

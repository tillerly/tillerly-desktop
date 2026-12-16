import { useTranslation } from 'react-i18next';
import type { AppView } from '@desktop/app/runner-app.interface';
import { ConfirmedSection } from './ConfirmedSection';
import { EnvironmentSection } from './EnvironmentSection';
import { FailureNotice } from './FailureNotice';
import { KeepingNotice } from './KeepingNotice';
import { LogsSection } from './LogsSection';
import { MachineSection } from './MachineSection';
import { NotificationsSection } from './NotificationsSection';
import { StateBar } from './StateBar';

// Settings of this machine (D157): the state and its actions — the fallback with no tray —, this
// machine, the environment of its sessions, what it confirmed of its member's Policy (D160), the
// notifications it shows, its logs. What the dashboard holds — the Runner's settings, the harness,
// Policies — opens there.
export const SettingsScreen = ({ view }: { view: AppView }) => {
  const { t } = useTranslation();
  return (
    <>
      <h1 className="text-xl font-semibold tracking-tight">{t('window.settingsTitle')}</h1>
      <StateBar view={view} />
      <KeepingNotice keeping={view.signIn.keeping} />
      <FailureNotice failure={view.failure} />
      <MachineSection view={view} />
      <EnvironmentSection view={view} />
      <ConfirmedSection confirmed={view.confirmed} asksAgain={view.machine.asksAgain} />
      <NotificationsSection mutes={view.mutes} />
      <LogsSection logs={view.machine.logs} />
    </>
  );
};

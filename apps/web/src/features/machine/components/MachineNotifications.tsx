import type { MutableNotificationKind } from '@tillerly/contracts/notifications/notifications.types';
import type { DesktopMutes } from '@tillerly/desktop/bridge/bridge.types';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { muteNotification } from '@/lib/desktop/desktop';
import { Checkbox } from '@tillerly/ui/atoms/checkbox';
import { Label } from '@tillerly/ui/atoms/label';
import { SettingRow } from '@tillerly/ui/molecules/SettingRow';
import { canChange, isShown, NOTIFICATION_KINDS } from '../notifications';

interface KindRowProps {
  kind: MutableNotificationKind;
  mutes: DesktopMutes;
}

// One kind, shown or muted at once on every machine of the person: the control plane keeps it, and the
// machine told again checks the box.
const KindRow = ({ kind, mutes }: KindRowProps) => {
  const { t } = useTranslation('machine');
  const id = useId();
  return (
    <div className="flex items-center gap-2">
      <Checkbox
        id={id}
        checked={isShown(mutes, kind)}
        disabled={!canChange(mutes)}
        onCheckedChange={(checked) => muteNotification({ kind, muted: checked !== true })}
      />
      <Label htmlFor={id}>{t(`notifications.kinds.${kind}`)}</Label>
    </div>
  );
};

// A Permission request, always told: checked, locked, and why.
const LockedRow = () => {
  const { t } = useTranslation('machine');
  const id = useId();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Checkbox id={id} checked disabled aria-describedby={`${id}-why`} />
      <Label htmlFor={id}>{t('notifications.kinds.permission_request')}</Label>
      <span id={`${id}-why`} className="text-sm text-text-3">
        {t('notifications.locked')}
      </span>
    </div>
  );
};

// What the person's machines tell them, by kind (D161): the same on each of them, applied at once. Why the
// boxes are off, or a change was not kept, is said above them, announced as it changes.
export const MachineNotifications = ({ mutes }: { mutes: DesktopMutes }) => {
  const { t } = useTranslation('machine');
  return (
    <SettingRow title={t('notifications.title')} hint={t('notifications.hint')}>
      <p aria-live="polite" className="text-sm text-text-2 empty:hidden">
        {mutes.problem && t(`notifications.problems.${mutes.problem}`)}
      </p>
      <LockedRow />
      {NOTIFICATION_KINDS.map((kind) => (
        <KindRow key={kind} kind={kind} mutes={mutes} />
      ))}
    </SettingRow>
  );
};

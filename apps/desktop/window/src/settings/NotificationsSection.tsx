import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { MutableNotificationKind } from '@tillerly/contracts/notifications/notifications.types';
import type { MutesView } from '@desktop/app/runner-app.interface';
import type { MutesProblem } from '@desktop/app/runner-app.types';
import { Checkbox } from '@tillerly/ui/atoms/checkbox';
import { Label } from '@tillerly/ui/atoms/label';
import { canChange, isMutedBy, isShown, NOTIFICATION_KINDS } from './notifications';
import { Section } from './Section';

// One kind, shown or muted at once on every machine of the member: the control plane keeps it, and
// the view the main process pushes back checks the box. Off until the mutes are read.
const KindRow = ({
  kind,
  shown,
  enabled,
}: {
  kind: MutableNotificationKind;
  shown: boolean;
  enabled: boolean;
}) => {
  const { t } = useTranslation();
  const id = useId();
  return (
    <div className="flex items-center gap-2 py-1">
      <Checkbox
        id={id}
        checked={shown}
        disabled={!enabled}
        onCheckedChange={(checked) =>
          void window.runnerApp.mute({ kind, muted: isMutedBy(checked) })
        }
      />
      <Label htmlFor={id}>{t(`window.notifications.kinds.${kind}`)}</Label>
    </div>
  );
};

// A Permission request, always told (D161): checked, locked, and why.
const LockedRow = () => {
  const { t } = useTranslation();
  const id = useId();
  return (
    <div className="col-span-2 flex items-center gap-2 py-1">
      <Checkbox id={id} checked disabled aria-describedby={`${id}-why`} />
      <Label htmlFor={id}>{t('window.notifications.kinds.permission_request')}</Label>
      <span id={`${id}-why`} className="text-text-3">
        {t('window.notifications.locked')}
      </span>
    </div>
  );
};

// Why the boxes are off, or a change was not kept; nothing when the mutes were read and kept.
const ProblemLine = ({ problem }: { problem: MutesProblem | null }) => {
  const { t } = useTranslation();
  if (problem === null) {
    return null;
  }
  return (
    // Announced as it changes, but not a status of its own: the window's status is the state bar's.
    <p aria-live="polite" className="text-text-2">
      {t(`window.notifications.problems.${problem}`)}
    </p>
  );
};

// Notifications (D161): what the member's machines tell them, each kind shown or muted, kept by
// their control plane — the same on each machine —, nothing saved here, nothing restarted.
export const NotificationsSection = ({ mutes }: { mutes: MutesView }) => {
  const { t } = useTranslation();
  return (
    <Section
      title={t('window.notifications.title')}
      description={t('window.notifications.description')}
    >
      <ProblemLine problem={mutes.problem} />
      <div className="grid grid-cols-2 gap-x-6">
        <LockedRow />
        {NOTIFICATION_KINDS.map((kind) => (
          <KindRow key={kind} kind={kind} shown={isShown(mutes, kind)} enabled={canChange(mutes)} />
        ))}
      </div>
    </Section>
  );
};

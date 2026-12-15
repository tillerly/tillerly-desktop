import type { ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import type { AppView } from '@desktop/app/runner-app.interface';
import { FailureNotice } from '@/settings/FailureNotice';
import { KeepingNotice } from '@/settings/KeepingNotice';
import { PairingNoticeLine } from './PairingNoticeLine';
import { PAIRING_PART, type PairingPart } from './pairing';
import { PairingCode } from './PairingCode';
import { PairingForm } from './PairingForm';
import { RevokedNotice } from './RevokedNotice';

const PARTS: Readonly<Record<PairingPart, ComponentType<{ view: AppView }>>> = {
  form: PairingForm,
  waiting: PairingCode,
};

// Pair this machine (D180): its name, then the code the application approves by itself once the
// person is signed in, what that approval says, and why the sign-in is not kept where the machine
// has no keyring. A control plane given since — Tillerly Desktop started again with --url — starts
// the form again.
export const PairingScreen = ({ view }: { view: AppView }) => {
  const { t } = useTranslation();
  const Part = PARTS[PAIRING_PART[view.phase]];
  return (
    <section aria-labelledby="pairing-title" className="flex flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 id="pairing-title" className="text-xl font-semibold tracking-tight">
          {t('window.pairing.title')}
        </h1>
        <p className="text-text-2">{t('window.pairing.description')}</p>
      </header>
      <KeepingNotice keeping={view.signIn.keeping} />
      <PairingNoticeLine signIn={view.signIn} />
      <RevokedNotice phase={view.phase} />
      <FailureNotice failure={view.failure} />
      <Part key={view.controlPlane ?? ''} view={view} />
    </section>
  );
};

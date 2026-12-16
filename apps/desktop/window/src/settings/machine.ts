import type { AppView } from '@desktop/app/runner-app.interface';
import { dayOf } from '@/lib/format';
import { i18next } from '@/lib/i18n';

// This machine's lines: paired with its control plane or not, since when, the Runner's version. With
// this machine's own API, its name and the version alone (D205): nobody pairs it.
export const pairedLineOf = (view: AppView): string => {
  if (view.here) {
    return view.name;
  }
  return view.host === null
    ? i18next.t('window.machine.notPaired', { name: view.name })
    : i18next.t('window.machine.paired', { name: view.name, host: view.host });
};

export const sinceLineOf = (view: AppView): string =>
  view.here || view.machine.pairedAt === null
    ? i18next.t('window.machine.version', { version: view.version })
    : i18next.t('window.machine.pairedOn', {
        date: dayOf(view.machine.pairedAt),
        version: view.version,
      });

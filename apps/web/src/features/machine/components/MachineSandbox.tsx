import type { DesktopMachine } from '@tillerly/desktop/bridge/bridge.types';
import { useTranslation } from 'react-i18next';
import { Section } from '@tillerly/ui/organisms/Section';
import { SettingRow } from '@tillerly/ui/molecules/SettingRow';
import { FOLDER_LISTS, folderCountsOf } from '../folders';
import { MachineFolders } from './MachineFolders';

// The sandbox of the sessions on this machine (D176, D206), closed: the folders they may write, those they
// never read, where their links may lead — each beside what the code allows already. Nothing until its
// settings are read.
export const MachineSandbox = ({ machine }: { machine: DesktopMachine }) => {
  const { t } = useTranslation('machine');
  const { settings } = machine;
  if (settings === null) {
    return null;
  }
  const counts = folderCountsOf(settings);
  return (
    <SettingRow title={t('sandbox.title')} hint={t('sandbox.hint')}>
      <Section
        title={[
          t('sandbox.counts.caches', { count: counts.caches }),
          t('sandbox.counts.noRead', { count: counts.noRead }),
          t('sandbox.counts.linkAllow', { count: counts.linkAllow }),
        ].join(' · ')}
      >
        <div className="flex flex-col gap-6">
          {FOLDER_LISTS.map((list) => (
            <MachineFolders key={list} list={list} folders={settings[list]} busy={machine.busy} />
          ))}
        </div>
      </Section>
    </SettingRow>
  );
};

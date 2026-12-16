import { machinePathSchema } from '@tillerly/desktop/bridge/bridge.validators';
import type { DesktopMachineSettings, MachineChange } from '@tillerly/desktop/bridge/bridge.types';
import type { GroupKey } from '@/lib/i18n/keys';

// The three lists of folders of the sandbox (D176, D206): what a session may write beyond its own folder,
// what it never reads, and where its links may lead.
export type FolderList = 'caches' | 'noRead' | 'linkAllow';

type FolderChange = Extract<MachineChange, { path: string; harness?: never }>;

interface FolderWords {
  title: GroupKey<'machine', 'sandbox.titles'>;
  hint: GroupKey<'machine', 'sandbox.hints'>;
  add: FolderChange['kind'];
  remove: FolderChange['kind'];
}

export const FOLDERS: Record<FolderList, FolderWords> = {
  caches: {
    title: 'sandbox.titles.caches',
    hint: 'sandbox.hints.caches',
    add: 'add_cache',
    remove: 'remove_cache',
  },
  noRead: {
    title: 'sandbox.titles.noRead',
    hint: 'sandbox.hints.noRead',
    add: 'add_no_read',
    remove: 'remove_no_read',
  },
  linkAllow: {
    title: 'sandbox.titles.linkAllow',
    hint: 'sandbox.hints.linkAllow',
    add: 'allow_link',
    remove: 'disallow_link',
  },
};

export const FOLDER_LISTS = Object.keys(FOLDERS) as FolderList[];

// Whether a path as typed is one the application takes: absolute, or under the home (`~/…`).
export const isMachinePath = (path: string): boolean => machinePathSchema.safeParse(path).success;

// How many folders each list of the closed section holds, as its line says them.
export const folderCountsOf = (settings: DesktopMachineSettings): Record<FolderList, number> => ({
  caches: settings.caches.length,
  noRead: settings.noRead.length,
  linkAllow: settings.linkAllow.length,
});

import {
  machinePathSchema,
  notWholeHomePathSchema,
} from '@tillerly/desktop/bridge/bridge.validators';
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

// Why a folder typed is not taken, so that Add never greys out in silence: the home or the root whole
// (D227), or a path that is neither absolute nor under the home. The first rule that does not hold is
// the refusal; nothing typed, none.
export type FolderRefusal = 'wholeHome' | 'notAPath';

const FOLDER_RULES: readonly { holds: (path: string) => boolean; refusal: FolderRefusal }[] = [
  { holds: (path) => notWholeHomePathSchema.safeParse(path).success, refusal: 'wholeHome' },
  { holds: isMachinePath, refusal: 'notAPath' },
];

export const FOLDER_REFUSAL: Record<FolderRefusal, GroupKey<'machine', 'sandbox.refused'>> = {
  wholeHome: 'sandbox.refused.wholeHome',
  notAPath: 'sandbox.refused.notAPath',
};

export const folderRefusalOf = (path: string): FolderRefusal | null =>
  path.trim() === '' ? null : (FOLDER_RULES.find(({ holds }) => !holds(path))?.refusal ?? null);

// How many folders each list of the closed section holds, as its line says them.
export const folderCountsOf = (settings: DesktopMachineSettings): Record<FolderList, number> => ({
  caches: settings.caches.length,
  noRead: settings.noRead.length,
  linkAllow: settings.linkAllow.length,
});

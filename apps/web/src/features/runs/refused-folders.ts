import type { RefusedFolder } from '@tillerly/runner/protocol/sandbox/sandbox.types';
import type { RunDetailView } from '@tillerly/contracts/runs/views/views.types';
import type { DesktopMachine, MachineChange } from '@tillerly/desktop/bridge/bridge.types';
import type { GroupKey } from '@/lib/i18n/keys';

type RefusedFolderKind = RefusedFolder['kind'];

// The folders a session was refused that its owner may allow on their machine (D206): why each was, what
// allows it, whether it is allowed now, and what starts again once every one of them is.
export const FOLDER_REFUSAL: Record<RefusedFolderKind, GroupKey<'runs', 'folders.refusal'>> = {
  link: 'folders.refusal.link',
  cache: 'folders.refusal.cache',
};

// A link is allowed by itself: where it leads is read on the machine, never told to the page.
const CHANGE: Record<RefusedFolderKind, (path: string) => MachineChange> = {
  link: (link) => ({ kind: 'allow_link_folder', link }),
  cache: (path) => ({ kind: 'add_cache', path }),
};

export const allowingOf = ({ kind, path }: RefusedFolder): MachineChange => CHANGE[kind](path);

// Allowed from this page, or among the folders the machine's sessions write already.
export const isFolderAllowed = (
  { path }: RefusedFolder,
  allowed: readonly string[],
  machine: DesktopMachine,
): boolean => allowed.includes(path) || (machine.settings?.caches.includes(path) ?? false);

// What starts again by itself: the ticket a resolver holds, resumed; a planned ticket none held yet,
// started on its plan; nothing for a session that went on, asked its member, or whose ticket was taken up
// since.
export type Restart =
  | { kind: 'resume'; ticketId: string }
  | { kind: 'start'; planId: string; ticketId: string }
  | { kind: 'none' };

type StoppedSession = Pick<RunDetailView, 'stop' | 'planId' | 'planTicketId'>;

const startOf = ({ planId, planTicketId }: StoppedSession): Restart =>
  planId === null || planTicketId === null
    ? { kind: 'none' }
    : { kind: 'start', planId, ticketId: planTicketId };

export const restartOf = (run: StoppedSession): Restart => {
  const { stop } = run;
  if (stop === null || !stop.open || stop.failureKind === null) {
    return { kind: 'none' };
  }
  return stop.ticketId === null ? startOf(run) : { kind: 'resume', ticketId: stop.ticketId };
};

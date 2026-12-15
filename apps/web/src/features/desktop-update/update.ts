import type {
  DesktopUpdate,
  DesktopUpdatePhase,
} from '@tillerly/runner/protocol/desktop/bridge/bridge.types';
import { UpdateRequiredError } from '@/lib/http/client';

// Tillerly Desktop's update, as the dashboard shows it (D173): the 426 found among what
// failed, and, by the update's phase, what the screen and the banner say and offer.
//
// The first 426 among the errors of the reads and the writes, or none.
export const updateRequiredOf = (errors: readonly (Error | null)[]): UpdateRequiredError | null =>
  errors.find((error): error is UpdateRequiredError => error instanceof UpdateRequiredError) ??
  null;

// What the person may ask of an update: download it, again after a failure, restart to install it, or
// hide the banner until the next start.
export type UpdateAction = 'download' | 'retry' | 'restart' | 'later';

// The screen of the 426: its line beside the title, by phase, and its one action. Update now
// downloads; once downloaded, the application restarts by itself (READY_RESTARTS).
export interface RequiredStep {
  line: 'downloading' | 'ready' | 'failed' | null;
  action: 'download' | 'retry' | null;
}

export const REQUIRED_STEP: Readonly<Record<DesktopUpdatePhase, RequiredStep>> = {
  none: { line: null, action: 'download' },
  available: { line: null, action: 'download' },
  downloading: { line: 'downloading', action: null },
  ready: { line: 'ready', action: null },
  failed: { line: 'failed', action: 'retry' },
};

// The banner: its line and its actions by phase, none while nothing is newer.
export interface BannerRow {
  line: 'available' | 'downloading' | 'ready' | 'failed';
  actions: readonly UpdateAction[];
}

export const BANNER: Readonly<Record<DesktopUpdatePhase, BannerRow | null>> = {
  none: null,
  available: { line: 'available', actions: ['download', 'later'] },
  downloading: { line: 'downloading', actions: [] },
  ready: { line: 'ready', actions: ['restart', 'later'] },
  failed: { line: 'failed', actions: ['retry', 'later'] },
};

// The banner shown: none once Later hid this version — a newer one shows it again at once.
export const bannerOf = (update: DesktopUpdate, hidden: string | null): BannerRow | null =>
  update.version !== null && update.version === hidden ? null : BANNER[update.phase];

// Whether the screen of the 426 restarts the application: once the version it asked is downloaded.
export const READY_RESTARTS: Readonly<Record<DesktopUpdatePhase, boolean>> = {
  none: false,
  available: false,
  downloading: false,
  ready: true,
  failed: false,
};

import type { MyRunnerView, RunnerView } from '@tillerly/contracts/runners/runners.types';
import type { DesktopMachinePhase } from '@tillerly/desktop/bridge/bridge.types';
import type { ParseKeys } from 'i18next';
import { cadenceOf, PRESENCE_GLYPH, type RunnerCadence } from '@/features/my-runner';
import type { MachineHead } from '@/features/runner';
import type { GlyphState } from '@tillerly/ui/molecules/StatusGlyph';

// The line of the member's machine in the sidebar (D138). In a browser it says the connection's words
// (CONTEXT.md, Machine): whether the API hears the machine — the glyph on its icon's corner, when there
// is one, what it says, and the sessions it runs while it is online. In Tillerly Desktop it says what
// This machine's head says, read from the application as the head reads it.
export interface RunnerLine {
  badge: GlyphState | null;
  label: ParseKeys<'shell'>;
  sessions: number | null;
}

// A Runner paired, by the glyph of its presence, as Settings › This machine draws it, on the corner of its
// icon only when it is not at work: online, the icon alone, its words say it; connecting
// or offline, their glyphs; no Runner, nothing set.
const LINE: Record<RunnerCadence, Pick<RunnerLine, 'badge' | 'label'>> = {
  online: { badge: null, label: 'runner.online' },
  connecting: { badge: PRESENCE_GLYPH.connecting, label: 'runner.connecting' },
  offline: { badge: PRESENCE_GLYPH.offline, label: 'runner.offline' },
  none: { badge: 'unset', label: 'runner.none' },
};

// Not readable: said in words, with no glyph of a problem — the Runner may well be fine.
const UNKNOWN: RunnerLine = { badge: 'unset', label: 'runner.unknown', sessions: null };

const sessionsOf = (runner: RunnerView | null): number | null =>
  runner?.online === true ? runner.runningSessions : null;

// Paused (D204): the person's own choice, said before where the Runner is; its sessions still counted,
// those that finish.
const PAUSED: Pick<RunnerLine, 'badge' | 'label'> = { badge: 'waiting', label: 'runner.paused' };

// The line for what was read of the Runner: nothing while it is read the first time, the unknown line
// once that failed with nothing read before.
export const runnerLineOf = (
  mine: MyRunnerView | undefined,
  failed: boolean,
): RunnerLine | null => {
  if (mine === undefined) {
    return failed ? UNKNOWN : null;
  }
  const line = mine.paused ? PAUSED : LINE[cadenceOf(mine.runner)];
  return { badge: line.badge, label: line.label, sessions: sessionsOf(mine.runner) };
};

// In Tillerly Desktop, the glyph of This machine's head on the bot's corner, but while the machine is at
// work — ready, running sessions —: the bot alone then, as a machine online in a browser.
export const machineBadgeOf = ({ glyph }: MachineHead): GlyphState | null =>
  glyph === 'done' ? null : glyph;

// Whether the machine's phase the application tells moved since the line last read it: the first one
// told, while the API is read anyway, is no move.
export const phaseMoved = (
  before: DesktopMachinePhase | undefined,
  now: DesktopMachinePhase | undefined,
): boolean => before !== undefined && now !== undefined && before !== now;

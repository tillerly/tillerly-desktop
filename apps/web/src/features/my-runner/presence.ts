import type { RunnerView } from '@tillerly/contracts/runners/runners.types';
import type { GlyphState } from '@tillerly/ui/molecules/StatusGlyph';

// The presence of the member's Runner, as every page reads it.
//
// Online; connecting — paired, never seen, within the API's RUNNER_CONNECTING_MS of its pairing —;
// or offline, its person's sessions waiting for it. The API says which (RunnerView.state), by the
// rule its waiting sessions' alert reads: the page never derives it.
export type RunnerPresence = RunnerView['state'];

export const presenceOf = (runner: RunnerView): RunnerPresence => runner.state;

// What the reading pace of the member's Runner depends on: its presence, or no Runner.
export type RunnerCadence = RunnerPresence | 'none';

export const cadenceOf = (runner: RunnerView | null): RunnerCadence =>
  runner === null ? 'none' : presenceOf(runner);

// Its glyph (D139): online is connected, done; connecting, at work within seconds (D75); offline, the
// member's sessions wait, a problem. The sidebar's line and Settings › Teams draw the same.
export const PRESENCE_GLYPH: Record<RunnerPresence, GlyphState> = {
  online: 'done',
  connecting: 'running',
  offline: 'failed',
};

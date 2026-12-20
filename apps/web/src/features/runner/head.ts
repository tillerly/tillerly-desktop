import type { MyRunnerView } from '@tillerly/contracts/runners/runners.types';
import type { RunView } from '@tillerly/contracts/runs/views/views.types';
import type { DesktopMachine, DesktopMachinePhase } from '@tillerly/desktop/bridge/bridge.types';
import { cadenceOf, type RunnerCadence } from '@/features/my-runner';
import type { GroupKey } from '@/lib/i18n/keys';
import type { GlyphState } from '@tillerly/ui/molecules/StatusGlyph';

// What the head of Settings › This machine says (D206): whether the machine is ready, paused or unable to
// run sessions, and the sessions running, finishing or waiting.
export interface MachineHead {
  glyph: GlyphState;
  key: GroupKey<'runner', 'head'>;
  count?: number;
}

interface HeadFacts {
  phase: DesktopMachinePhase;
  paused: boolean;
  running: number;
  queued: number;
}

// What each phase says while the machine is not online: with this machine's own API one of the last two.
const PHASE_HEAD: Record<Exclude<DesktopMachinePhase, 'online'>, MachineHead> = {
  connecting: { glyph: 'running', key: 'head.connecting' },
  offline: { glyph: 'failed', key: 'head.offline' },
  not_paired: { glyph: 'unset', key: 'head.notPaired' },
  revoked: { glyph: 'failed', key: 'head.revoked' },
  stopped: { glyph: 'waiting', key: 'head.stopped' },
  starting: { glyph: 'running', key: 'head.starting' },
  stopping: { glyph: 'running', key: 'head.stopping' },
  restarting: { glyph: 'running', key: 'head.restarting' },
  saving: { glyph: 'running', key: 'head.saving' },
  pairing: { glyph: 'running', key: 'head.pairing' },
  unpairing: { glyph: 'running', key: 'head.unpairing' },
  getting_ready: { glyph: 'running', key: 'head.gettingReady' },
  repairing: { glyph: 'running', key: 'head.repairing' },
  failed: { glyph: 'failed', key: 'head.failed' },
};

// What an online machine says, the first rule that holds: paused by its person (D204) — its sessions
// finishing, then those that wait —, else the sessions it runs.
const ONLINE_HEADS: readonly {
  holds: (facts: HeadFacts) => boolean;
  head: (facts: HeadFacts) => MachineHead;
}[] = [
  {
    holds: ({ paused, running }) => paused && running > 0,
    head: ({ running }) => ({ glyph: 'waiting', key: 'head.finishing', count: running }),
  },
  {
    holds: ({ paused, queued }) => paused && queued > 0,
    head: ({ queued }) => ({ glyph: 'waiting', key: 'head.waiting', count: queued }),
  },
  { holds: ({ paused }) => paused, head: () => ({ glyph: 'waiting', key: 'head.paused' }) },
  {
    holds: ({ running }) => running > 0,
    head: ({ running }) => ({ glyph: 'done', key: 'head.running', count: running }),
  },
];

const READY: MachineHead = { glyph: 'done', key: 'head.ready' };

export const headOf = (facts: HeadFacts): MachineHead =>
  facts.phase === 'online'
    ? (ONLINE_HEADS.find(({ holds }) => holds(facts))?.head(facts) ?? READY)
    : PHASE_HEAD[facts.phase];

// Where the machine is, in a browser: what the API knows of it.
const PHASE_OF: Record<RunnerCadence, DesktopMachinePhase> = {
  online: 'online',
  connecting: 'connecting',
  offline: 'offline',
  none: 'not_paired',
};

// The sessions that wait: none counted while they are not read, so that the head then says Paused alone.
const queuedOf = (runs: readonly RunView[] | undefined): number =>
  runs?.filter((run) => run.status === 'queued').length ?? 0;

// The head's facts: where the machine is and what it runs by the application, which knows it first, else by
// the API; the pause and what waits by the API.
export const headFactsOf = (
  mine: MyRunnerView,
  machine: DesktopMachine | null,
  runs: readonly RunView[] | undefined,
): HeadFacts => ({
  phase: machine?.phase ?? PHASE_OF[cadenceOf(mine.runner)],
  paused: mine.paused,
  running: machine?.sessions ?? mine.runner?.runningSessions ?? 0,
  queued: queuedOf(runs),
});

// What the machine is named, and Tillerly's version there, once it is known: the application's, else what
// the API knows of it.
export const namedOf = (
  { runner }: MyRunnerView,
  machine: DesktopMachine | null,
): { name: string; version: string | null } =>
  machine ?? { name: runner?.name ?? '', version: runner?.version ?? null };

import type { ActorType, ActorView } from '@tillerly/contracts/actors/actors.types';
import { runPath } from '@/lib/pages/paths/runs';
import { duration } from '@tillerly/ui/lib/format/format';
import { i18n } from '@/lib/i18n/i18n';
import type { GlyphState } from '@tillerly/ui/molecules/StatusGlyph';
import { FIRST_RESOLVER_SLOT } from './human-action-author';
import { workActionPath } from '@/lib/pages/paths/delivery';
import type { RunView } from '@tillerly/contracts/runs/views/views.types';
import type { HumanActionView } from '@tillerly/contracts/work/human-actions/human-actions.types';

// The Agents of Work (CONTEXT.md): the slots of the member's Runner, each with what it does
// now — a session running or queued, a human action it waits on —, or Free.
export type AgentDoing = 'running' | 'queued' | 'waitsForYou' | 'free';

export interface AgentRow {
  // The slot, as a key: its actor and its number.
  id: string;
  // Its actor: Settings › Runner counts the resolvers busy.
  actorType: ActorType;
  name: string;
  doing: AgentDoing;
  // What its session works on: a ticket, a plan, a project; none when it has no session.
  subject: string | null;
  // When its running session started.
  startedAt: string | null;
  // Where its row leads: its session, or what it asks; nowhere when it is free.
  to: string | null;
}

// Each actor in the order of the list: the resolvers first, as many as the member's slots. The
// publisher, which only runs while a plan is published, is listed only then.
const ORDER: readonly ActorType[] = ['resolver', 'planner', 'publisher', 'triage'];

const LISTED: Record<ActorType, 'always' | 'whenBusy'> = {
  resolver: 'always',
  planner: 'always',
  publisher: 'whenBusy',
  triage: 'always',
};

// The resolvers are numbered (Resolver 1…N); the others are one each.
const NUMBERED: Record<ActorType, boolean> = {
  resolver: true,
  planner: false,
  publisher: false,
  triage: false,
};

// What a session of each actor works on.
const SUBJECT: Record<ActorType, (run: RunView) => string | null> = {
  resolver: (run) => run.targetTicketKey ?? run.followUpTicketKey ?? run.ticketKeys.at(0) ?? null,
  planner: (run) => run.planTitle,
  publisher: (run) => run.planTitle,
  triage: (run) => run.projectName,
};

export const AGENT_GLYPH: Record<AgentDoing, GlyphState> = {
  running: 'running',
  queued: 'waiting',
  waitsForYou: 'needs-you',
  free: 'unset',
};

interface Slot {
  actor: ActorView;
  slot: number;
}

// What a session or a human action names of the slot it is on: its actor and its number, either
// unknown; a number unknown is the first slot (FIRST_RESOLVER_SLOT).
interface SlotHolder {
  actorType: ActorType | null;
  slot: number | null;
}

const slotsOf = (actor: ActorView): Slot[] =>
  Array.from({ length: actor.slots }, (_, index) => ({ actor, slot: index + 1 }));

const isOf =
  ({ actor, slot }: Slot) =>
  (item: SlotHolder): boolean =>
    item.actorType === actor.type && (item.slot ?? FIRST_RESOLVER_SLOT) === slot;

const nameOf = ({ actor, slot }: Slot): string =>
  NUMBERED[actor.type]
    ? i18n.t('delivery:agents.numbered', { name: actor.name, slot })
    : actor.name;

const sessionRow = (slot: Slot, run: RunView, doing: AgentDoing): AgentRow => ({
  id: `${slot.actor.type}-${slot.slot}`,
  actorType: slot.actor.type,
  name: nameOf(slot),
  doing,
  subject: SUBJECT[slot.actor.type](run) ?? run.projectName,
  startedAt: run.startedAt,
  to: runPath(run.id),
});

const askingRow = (slot: Slot, action: HumanActionView): AgentRow => ({
  id: `${slot.actor.type}-${slot.slot}`,
  actorType: slot.actor.type,
  name: nameOf(slot),
  doing: 'waitsForYou',
  subject: action.ticketKey,
  startedAt: null,
  to: workActionPath(action.id),
});

const freeRow = (slot: Slot): AgentRow => ({
  id: `${slot.actor.type}-${slot.slot}`,
  actorType: slot.actor.type,
  name: nameOf(slot),
  doing: 'free',
  subject: null,
  startedAt: null,
  to: null,
});

// A slot's row: its session running, else queued, else the human action it waits on, else free.
const rowOf = (
  slot: Slot,
  runs: readonly RunView[],
  open: readonly HumanActionView[],
): AgentRow => {
  const ofSlot = runs.filter(isOf(slot));
  const running = ofSlot.find((run) => run.status === 'running');
  if (running !== undefined) {
    return sessionRow(slot, running, 'running');
  }
  const queued = ofSlot.find((run) => run.status === 'queued');
  if (queued !== undefined) {
    return sessionRow(slot, queued, 'queued');
  }
  const asking = open.find(isOf(slot));
  return asking === undefined ? freeRow(slot) : askingRow(slot, asking);
};

const isListed = (row: AgentRow, actor: ActorView): boolean =>
  LISTED[actor.type] === 'always' || row.doing !== 'free';

export const agentRowsOf = ({
  actors,
  runs,
  open,
}: {
  actors: readonly ActorView[];
  runs: readonly RunView[];
  open: readonly HumanActionView[];
}): AgentRow[] =>
  ORDER.flatMap((type) => actors.filter((actor) => actor.type === type)).flatMap((actor) =>
    slotsOf(actor)
      .map((slot) => rowOf(slot, runs, open))
      .filter((row) => isListed(row, actor)),
  );

// What a row says under the agent's name: what its session works on and for how long, that it is
// queued, that it waits for the member, or Free.
const LINE: Record<AgentDoing, (row: AgentRow, now: number) => string> = {
  running: (row, now) =>
    i18n.t('delivery:agents.running', {
      subject: row.subject ?? '',
      elapsed: duration(row.startedAt === null ? null : now - Date.parse(row.startedAt)),
    }),
  queued: (row) => i18n.t('delivery:agents.queued', { subject: row.subject ?? '' }),
  waitsForYou: () => i18n.t('delivery:agents.waitsForYou'),
  free: () => i18n.t('delivery:agents.free'),
};

export const agentLineOf = (row: AgentRow, now: number): string => LINE[row.doing](row, now);

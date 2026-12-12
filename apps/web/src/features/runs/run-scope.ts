import type { ListRunsQuery, RunView } from '@tillerly/contracts/runs/views/views.types';
import type { RunsKey } from './labels';

// The sessions the sidebar lists beside one: those of its plan — a plan's turns, its publishing and
// the resolvers of its tickets —, else those of its ticket, else, for a triage, the project's
// triages; none for a session of none of them.

// The sessions the sidebar lists beside one: those of its plan, else of its ticket, else its
// project's triages, with the heading of each; none for a session of none of them.
//
// What the list asks GET /api/runs for.
export type ScopeQuery = Pick<ListRunsQuery, 'planId' | 'ticketKey' | 'projectId' | 'actorType'>;

export interface RunScope {
  kind: 'plan' | 'ticket' | 'triages';
  // What the heading names: the plan's title, the ticket's key, the project's name.
  name: string;
  query: ScopeQuery;
}

type ScopedRun = Pick<
  RunView,
  | 'planId'
  | 'planTitle'
  | 'targetTicketKey'
  | 'followUpTicketKey'
  | 'ticketKeys'
  | 'actorType'
  | 'projectId'
  | 'projectName'
>;

// The ticket a session is about: the planned ticket it works on, the one it follows up, else the
// first it claimed.
const ticketKeyOf = (run: ScopedRun): string | null =>
  run.targetTicketKey ?? run.followUpTicketKey ?? run.ticketKeys.at(0) ?? null;

const ofPlan = (run: ScopedRun): RunScope | null =>
  run.planId === null
    ? null
    : { kind: 'plan', name: run.planTitle ?? run.planId, query: { planId: run.planId } };

const ofTicket = (run: ScopedRun): RunScope | null => {
  const ticketKey = ticketKeyOf(run);
  return ticketKey === null ? null : { kind: 'ticket', name: ticketKey, query: { ticketKey } };
};

const ofTriages = (run: ScopedRun): RunScope | null =>
  run.actorType !== 'triage' || run.projectId === null
    ? null
    : {
        kind: 'triages',
        name: run.projectName ?? run.projectId,
        query: { projectId: run.projectId, actorType: 'triage' },
      };

// The first that gives a scope decides; none gives none.
const SCOPE_RULES: readonly ((run: ScopedRun) => RunScope | null)[] = [ofPlan, ofTicket, ofTriages];

export const runScopeOf = (run: ScopedRun): RunScope | null =>
  SCOPE_RULES.reduce<RunScope | null>((found, rule) => found ?? rule(run), null);

// The heading of the list, by scope.
export const SCOPE_HEADING: Record<RunScope['kind'], RunsKey> = {
  plan: 'list.ofPlan',
  ticket: 'list.ofTicket',
  triages: 'list.triages',
};

import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type { RunView } from '@tillerly/contracts/runs/views/views.types';
import { BUILDER_PATH } from '@/lib/pages/paths/builder';
import { WORK_PATH } from '@/lib/pages/paths/delivery';
import { PLANS_PATH } from '@/lib/pages/paths/plans';
import { TRIAGE_PATH } from '@/lib/pages/paths/triage';
import { ticketKeyOf } from './run-scope';

// The page of the sidebar a session's work belongs to, with its words: the first crumb of its page,
// and the entry the sidebar lights on it (D218).
export interface RunSection {
  label: 'nav.work' | 'nav.builder' | 'nav.plans' | 'nav.triage';
  to: string;
}

const WORK: RunSection = { label: 'nav.work', to: WORK_PATH };
const BUILDER: RunSection = { label: 'nav.builder', to: BUILDER_PATH };
const PLANS: RunSection = { label: 'nav.plans', to: PLANS_PATH };
const TRIAGE: RunSection = { label: 'nav.triage', to: TRIAGE_PATH };

type SectionedRun = Pick<
  RunView,
  'actorType' | 'planId' | 'targetTicketKey' | 'followUpTicketKey' | 'ticketKeys' | 'projectId'
>;

const ofPlan = ({ planId }: SectionedRun): RunSection => (planId === null ? WORK : PLANS);

const ofBuilderTicket = (run: SectionedRun): RunSection =>
  ticketKeyOf(run) === null ? WORK : BUILDER;

// A triage of no project has no triages beside it (runScopeOf): it is on Work, whose entry has no
// list of sessions.
const ofTriage = ({ projectId }: SectionedRun): RunSection => (projectId === null ? WORK : TRIAGE);

// By its agent: a plan's turns and its publishing are its plan's, on Plans; a resolver's is its
// Builder ticket's, in the Builder; a triage's, of its project, on Triage; one of none of them — no
// plan, no ticket held yet, no project — on Work. Each page but Work has the session's list
// (runScopeOf), which its entry opens with the sidebar collapsed.
const SECTION_OF: Record<ActorType, (run: SectionedRun) => RunSection> = {
  planner: ofPlan,
  publisher: ofPlan,
  resolver: ofBuilderTicket,
  triage: ofTriage,
};

export const runSectionOf = (run: SectionedRun): RunSection => SECTION_OF[run.actorType](run);

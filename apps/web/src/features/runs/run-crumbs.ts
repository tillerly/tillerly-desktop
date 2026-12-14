import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import { BUILDER_PATH } from '@/lib/pages/paths/builder';
import { PLANS_PATH, planPath } from '@/lib/pages/paths/plans';
import { TRIAGE_PATH } from '@/lib/pages/paths/triage';
import { i18n } from '@/lib/i18n/i18n';
import type { TrailCrumb } from '@tillerly/ui/molecules/Trail';
import { subjectOf } from './run-facts';
import type { RunView } from '@tillerly/contracts/runs/views/views.types';

// The breadcrumb of a session's page (06-run): the page its work belongs to, what it works on — its
// plan, a link; else its ticket or its project, a key with no page —, then the session's slot.

// The page each actor's work is on: a resolver's in the Builder, a plan's turns and publishing on
// Plans, a triage on Triage.
const SECTION: Record<
  ActorType,
  { label: 'nav.builder' | 'nav.plans' | 'nav.triage'; to: string }
> = {
  resolver: { label: 'nav.builder', to: BUILDER_PATH },
  planner: { label: 'nav.plans', to: PLANS_PATH },
  publisher: { label: 'nav.plans', to: PLANS_PATH },
  triage: { label: 'nav.triage', to: TRIAGE_PATH },
};

type CrumbedRun = Pick<
  RunView,
  | 'actorType'
  | 'planId'
  | 'planTitle'
  | 'projectName'
  | 'targetTicketKey'
  | 'followUpTicketKey'
  | 'ticketKeys'
>;

// What it works on: its plan, linked; else its ticket; else its project.
const subjectCrumbOf = (run: CrumbedRun): TrailCrumb =>
  run.planId === null
    ? {
        label:
          run.targetTicketKey ?? run.followUpTicketKey ?? run.ticketKeys.at(0) ?? subjectOf(run),
        to: null,
      }
    : { label: run.planTitle ?? run.planId, to: planPath(run.planId) };

// The breadcrumb of a session's page (06-run): the page its work belongs to, what it works on — its
// plan, a link; else its ticket or its project —, then the session's slot.
//
// The section and the subject, a subject the session has none of left out; the slot is the page's
// own title.
export const crumbsOf = (run: CrumbedRun): TrailCrumb[] => {
  const section = SECTION[run.actorType];
  return [{ label: i18n.t(`shell:${section.label}`), to: section.to }, subjectCrumbOf(run)].filter(
    (crumb) => crumb.label !== '',
  );
};

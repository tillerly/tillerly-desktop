import { planPath } from '@/lib/pages/paths/plans';
import { i18n } from '@/lib/i18n/i18n';
import type { TrailCrumb } from '@tillerly/ui/molecules/Trail';
import { subjectOf } from './run-facts';
import { ticketKeyOf } from './run-scope';
import { runSectionOf } from './run-section';
import type { RunView } from '@tillerly/contracts/runs/views/views.types';

// The breadcrumb of a session's page (06-run): the page its work belongs to, what it works on — its
// plan, a link; else its ticket or its project, a key with no page —, then the session's slot.

type CrumbedRun = Pick<
  RunView,
  | 'actorType'
  | 'planId'
  | 'planTitle'
  | 'projectId'
  | 'projectName'
  | 'targetTicketKey'
  | 'followUpTicketKey'
  | 'ticketKeys'
>;

// What it works on: its plan, linked; else its ticket; else its project.
const subjectCrumbOf = (run: CrumbedRun): TrailCrumb =>
  run.planId === null
    ? {
        label: ticketKeyOf(run) ?? subjectOf(run),
        to: null,
      }
    : { label: run.planTitle ?? run.planId, to: planPath(run.planId) };

// The breadcrumb of a session's page (06-run): the page its work belongs to — the entry the sidebar
// lights on it (runSectionOf, D218) —, what it works on — its plan, a link; else its ticket or its
// project —, then the session's slot.
//
// The section and the subject, a subject the session has none of left out; the slot is the page's
// own title.
export const crumbsOf = (run: CrumbedRun): TrailCrumb[] => {
  const section = runSectionOf(run);
  return [{ label: i18n.t(`shell:${section.label}`), to: section.to }, subjectCrumbOf(run)].filter(
    (crumb) => crumb.label !== '',
  );
};

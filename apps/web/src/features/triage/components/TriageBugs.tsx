import { StartWorkflow } from '@/features/builder';
import { useTicketUrlOf } from '@/features/workspace';
import { ExternalLink } from '@tillerly/ui/molecules/Link';
import { startRepositoriesOf } from '../past-triages';
import type { TriageRunView } from '@tillerly/contracts/runs/views/views.types';

// Start Workflow on a bug, in the project the triage read; none once the project is gone.
const StartBug = ({ triage, ticketKey }: { triage: TriageRunView; ticketKey: string }) => {
  const repositories = startRepositoriesOf(triage);
  if (repositories.length === 0) {
    return null;
  }
  // Its new branch is named by the tracker of its project, which the triage does not know (D136).
  return <StartWorkflow ticketKey={ticketKey} repositories={repositories} newBranch={null} />;
};

// The bugs a triage filed: each its key, linked on the tracker of its project, and Start
// Workflow, as Work offers it on the bug's human action.
export const TriageBugs = ({ triage }: { triage: TriageRunView }) => {
  const urlOf = useTicketUrlOf();
  return (
    <ul className="flex flex-col gap-2">
      {triage.bugs.map((key) => (
        <li
          key={key}
          aria-label={key}
          className="flex items-center justify-between gap-3 rounded-md border px-3 py-2"
        >
          <ExternalLink
            href={urlOf({ projectId: triage.projectId ?? '', key })}
            className="font-mono text-xs"
          >
            {key}
          </ExternalLink>
          <StartBug triage={triage} ticketKey={key} />
        </li>
      ))}
    </ul>
  );
};

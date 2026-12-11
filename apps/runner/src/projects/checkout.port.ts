import type { WorkingArea } from './projects.interface';
import type { CheckoutRequest } from '../protocol/projects/projects.types';

// Where a run works on the machine of its Runner: the port between a job, which names the projects of
// a run and the kind of working area it needs, and the folders of that machine. FolderCheckout finds
// them in the member's repositories folder, CloneCheckout in the Runner's own clones (D83), and
// SourceCheckout picks one by where the member's projects come from; a container is the next
// implementation.
export abstract class Checkout {
  // The working area of a run on this machine: its folder, the folders it also reads, the ones to
  // create, the repository of its .nvmrc, the paths its prompt names and what its log is told first.
  // Throws a refusal (ProjectNotCheckedOut, ProjectNotCloned) when a project of the run cannot be
  // checked out here. The signal stops what it runs — a clone — when the session is cancelled.
  abstract resolve(request: CheckoutRequest, signal: AbortSignal): Promise<WorkingArea>;

  // The session that worked in the area ended: its clones are no longer read by it.
  abstract release(area: WorkingArea): void;
}

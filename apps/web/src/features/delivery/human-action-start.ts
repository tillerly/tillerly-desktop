import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type { ProjectTicketRepository } from '@tillerly/contracts/builder/project-tickets/project-tickets.types';
import type { HumanActionView } from '@tillerly/contracts/work/human-actions/human-actions.types';

// Whose items start a ticket: the triage's, which ask to groom a bug it filed. A table over the
// actors, so that a new one does not compile until it is said.
const STARTS_A_TICKET: Record<ActorType, boolean> = {
  triage: true,
  resolver: false,
  planner: false,
  publisher: false,
};

// What an item's Start offers: its ticket, the one project it starts in, and its new branch.
export interface HumanActionStart {
  ticketKey: string;
  repositories: ProjectTicketRepository[];
  newBranch: string | null;
}

const startsATicket = (actorType: ActorType | null): boolean =>
  actorType !== null && STARTS_A_TICKET[actorType];

// What a bug the triage filed starts with, from the item that asks to groom it: its key and the
// project the triage read, the only one it starts in; none for any other item, or once it is done —
// the API ticks it when the ticket starts.
export const startOf = ({
  done,
  actorType,
  ticketKey,
  projectId,
  projectName,
}: HumanActionView): HumanActionStart | null =>
  !done && startsATicket(actorType) && ticketKey !== null
    ? {
        ticketKey,
        repositories: [{ id: projectId, name: projectName, read: true, codeHost: null }],
        // Its new branch is named by the tracker of its project, which the item does not know (D136).
        newBranch: null,
      }
    : null;

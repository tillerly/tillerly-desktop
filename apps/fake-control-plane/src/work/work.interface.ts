import type { HumanActionView } from '@tillerly/contracts/work/human-actions/human-actions.types';
import type { TicketView } from '@tillerly/contracts/work/work.types';

// Work's state in a tenant: the resolvers' tickets and the human actions, kept as the views they are
// — a write changes their fields, a builder wrote them whole.
export interface WorkState {
  tickets: TicketView[];
  humanActions: HumanActionView[];
}

import { pageSchemaOf } from '@tillerly/contracts/common/common.validators';
import { ticketViewSchema } from '@tillerly/contracts/work/work.validators';

// GET /api/tickets answers a page of tickets (WorkController.listTickets), a route the table of
// answers does not name: its schema, from the contract's factory and view, until the API names one.
export const ticketViewPageSchema = pageSchemaOf(ticketViewSchema);

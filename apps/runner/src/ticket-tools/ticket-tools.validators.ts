import { ticketKeySchema } from '../protocol/connectors/connectors.validators';

// The argument of every tool of the Runner's MCP server (D86): a ticket of the session, by its key. A
// tool argument is untrusted input, parsed like an HTTP body.
export const ticketToolShape = { ticket: ticketKeySchema };

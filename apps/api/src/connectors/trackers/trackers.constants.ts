// Every ticket tracker the service reads, each one a `TicketTracker` adapter.
export const TICKET_TRACKERS = Symbol('TICKET_TRACKERS');

// The most tickets one search of a tracker answers: the most recently updated. Every adapter stops
// there, and says the list is truncated.
export const TRACKER_MAX_TICKETS = 1000;

// The open epics a search answers: the most recently updated, the rest found by searching.
export const TRACKER_MAX_EPICS = 50;

// Where a ticket's key goes in the page of a ticket its tracker answers
// (TicketTracker.ticketUrlTemplate): the dashboard writes the key there, URL-encoded.
export const TICKET_KEY_SLOT = '{key}';

// The key a prompt's examples show when its project reaches no tracker the service knows: the prompt
// then says that no ticket tracker is connected.
export const NO_TICKET_KEY_EXAMPLE = 'KEY-123';

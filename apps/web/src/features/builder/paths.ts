// The pages of the builder feature: their routes for the router (app/), and their paths, built once
// here for every link to them. The Builder ticket shown is in the URL; Start Workflow has a path of
// its own, which the router ranks before a ticket's, and the ticket chosen on it is in its URL too.

export const BUILDER_PATH = '/builder';

export const BUILDER_START_PATH = `${BUILDER_PATH}/start`;

export const BUILDER_START_TICKET_ROUTE = `${BUILDER_START_PATH}/:key`;

export const BUILDER_TICKET_ROUTE = `${BUILDER_PATH}/:id`;

export const builderTicketPath = (id: string): string => `${BUILDER_PATH}/${id}`;

// A key of GitHub holds a slash and a hash (org/repo#12): it is one segment of the path, encoded.
export const builderStartTicketPath = (key: string): string =>
  `${BUILDER_START_PATH}/${encodeURIComponent(key)}`;

// The Triage page: the router declares the same path.
export const TRIAGE_PATH = '/triage';

// A triage chosen on Triage, in the URL: a reload, a link or Back keeps it.
export const TRIAGE_RUN_ROUTE = `${TRIAGE_PATH}/:id`;

export const triagePath = (id: string): string => `${TRIAGE_PATH}/${id}`;

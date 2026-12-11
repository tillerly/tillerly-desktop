import { ALERT_LINKS } from '@tillerly/contracts/overview/overview.constants';

// The Work page, built once here for every link to it and for the router (app/); the API's alerts
// link to it too, so the API's link is the one owner.
export const WORK_PATH = ALERT_LINKS.work;

// A human action chosen on Work, in the URL: a reload, a link or Back keeps it.
export const WORK_ACTION_ROUTE = `${WORK_PATH}/:id`;

export const workActionPath = (id: string): string => `${WORK_PATH}/${id}`;

// The pages of the plans feature: their routes for the router (app/), and their paths, built once
// here for every link to them.

export const PLANS_PATH = '/plans';

export const PLAN_ROUTE = `${PLANS_PATH}/:id`;

// The form of a new plan (D146): a route of its own, which ⌘K reaches.
export const NEW_PLAN_PATH = `${PLANS_PATH}/new`;

export const planPath = (id: string): string => `${PLANS_PATH}/${id}`;

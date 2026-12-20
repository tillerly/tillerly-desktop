// The barrel of the plans feature: what the other features and app/ may import. Its keys and its
// paths are in lib/ (D197, D198): a link to a plan reads planPath there, a write states its effects.
export * from './labels';
export * from './queries';
// A question answered with the recommendation picked, its options and Other: the planner's, and a
// stopped session's on Work (D159).
export { QuestionCard } from './components/QuestionCard';
export { answersOf, NO_PICKS, pickOf, withChoice, withOwn, type QuestionPicks } from './questions';
// Reassign, which the Builder offers for a ticket's plan.
export { ReassignDialog } from './components/ReassignDialog';
// The descriptors of the feature's pages, which app/pages.ts lists for the router, the sidebar and
// Settings.
export { NEW_PLAN_PAGE, PLAN_PAGE, PLANS_PAGE } from './pages';
// The plans in the sidebar, under the navigation while Plans is open.
export { PlanList } from './components/PlanList';
// The same list in a menu, the sidebar collapsed to its icons (D218).
export { PlansListMenu } from './components/PlansListMenu';

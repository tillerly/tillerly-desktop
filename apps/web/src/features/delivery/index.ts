// The barrel of the delivery feature: what the other features and app/ may import.
export * from './queries';
// The Agents in the sidebar, while Work is open.
export { AgentList } from './components/AgentList';
// The descriptors of the feature's pages, which app/pages.ts lists for the router, the sidebar and
// Settings.
export { WORK_ACTION_PAGE, WORK_PAGE } from './pages';

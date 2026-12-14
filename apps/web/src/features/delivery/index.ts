// The barrel of the delivery feature: what the other features and app/ may import.
export * from './queries';
// The Agents in the sidebar, while Work is open; their rows, the slots of Settings › Runner.
export { AgentList } from './components/AgentList';
export { AGENT_GLYPH, agentLineOf, agentRowsOf, type AgentRow } from './agents';
// The descriptors of the feature's pages, which app/pages.ts lists for the router, the sidebar and
// Settings.
export { WORK_ACTION_PAGE, WORK_PAGE } from './pages';

// The barrel of the connectors feature: what the other features and app/ may import. Its keys and
// its paths are in lib/ (D197, D198); a credential's form is the credentials feature's.
export * from './labels';
export * from './queries';
export { connectorStateOf } from './connector-state';
// The descriptors of the feature's pages, which app/pages.ts lists for the router, the sidebar and
// Settings.
export { CONNECTOR_PAGE, CONNECTORS_PAGE } from './pages';

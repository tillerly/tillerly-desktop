// The barrel of the harness feature: what the other features and app/ may import, leaf modules
// first (the keys and the path before the hooks and the pages, which import other barrels).
export * from './keys';
// The path of the Harness page: the router declares the same pattern.
export { HARNESS_PATH } from './paths';
export * from './queries';
// The descriptors of the feature's pages, which app/pages.ts lists for the router, the sidebar and
// Settings.
export { HARNESS_PAGE } from './pages';

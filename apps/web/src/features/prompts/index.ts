// The barrel of the prompts feature: what app/ and the other features may import, leaf modules first.
export { PROMPTS_PATH, promptVersionPath } from './paths';
export { promptsKeys } from './keys';
export { PromptsActorList } from './components/PromptsActorList';
// The descriptors of the feature's pages, which app/pages.ts lists for the router and the sidebar.
export { PROMPT_PAGE, PROMPTS_ACTOR_PAGE, PROMPTS_PAGE } from './pages';

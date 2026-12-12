import { ROOT_PATH } from '@/lib/pages/paths';

// The control panel's pages (D116), under the panel's base (/admin): their routes for the router
// (app/), and their paths, built once here for every link to them.
//
// The organizations: the panel's home.
export const PLATFORM_PATH = ROOT_PATH;

export const ORGANIZATION_ROUTE = '/organizations/:organizationId';

export const organizationPath = (organizationId: string): string =>
  `/organizations/${organizationId}`;

// The built-in blocks of the Prompt Studio's library: the panel's second page.
export const PROMPT_BLOCKS_PATH = '/prompt-blocks';

// Any other address under the control panel: its Page not found.
export const PLATFORM_ANY_PATH = '*';

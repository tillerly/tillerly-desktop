import { BlocksIcon, Building2Icon } from 'lucide-react';
import { pageOf, parsedPageOf } from '@/lib/pages/page';
import { platformOrganizationRouteSchema } from '@/lib/pages/route-params';
import { OrganizationPage } from './OrganizationPage';
import { OrganizationsPage } from './OrganizationsPage';
import { ORGANIZATION_ROUTE, PLATFORM_PATH, PROMPT_BLOCKS_PATH } from './paths';
import { PromptBlocksPage } from './PromptBlocksPage';

// The control panel's pages (D116), in its own frame: the organizations, one organization's registry
// by the id its route names, and the built-in prompt blocks. The header offers the two that have
// an entry, Organizations first.
export const ORGANIZATIONS_PAGE = pageOf(
  {
    path: PLATFORM_PATH,
    place: 'panel',
    nav: { label: 'nav.organizations', icon: Building2Icon },
  },
  () => <OrganizationsPage />,
);

export const ORGANIZATION_PAGE = parsedPageOf(
  { path: ORGANIZATION_ROUTE, place: 'panel' },
  platformOrganizationRouteSchema,
  ({ organizationId }) => <OrganizationPage organizationId={organizationId} />,
);

export const PROMPT_BLOCKS_PAGE = pageOf(
  {
    path: PROMPT_BLOCKS_PATH,
    place: 'panel',
    nav: { label: 'nav.promptBlocks', icon: BlocksIcon },
  },
  () => <PromptBlocksPage />,
);

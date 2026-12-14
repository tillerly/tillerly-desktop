import { useMatch } from 'react-router';
import { BUILDER_PATH, BUILDER_START_PATH } from '@/lib/pages/paths/builder';
import { BuilderTicketList } from './BuilderTicketList';
import { StartFilters } from './StartFilters';
import { patternInShownTenant } from '@/lib/pages/tenant-paths';

// What the sidebar holds under the navigation while a page of the Builder is open: the filters of
// Start Workflow on its pages, the Builder tickets on the others; nothing elsewhere.
export const BuilderSidebar = () => {
  const inBuilder = useMatch(patternInShownTenant(`${BUILDER_PATH}/*`));
  const onStart = useMatch(patternInShownTenant(`${BUILDER_START_PATH}/*`));
  if (inBuilder === null) {
    return null;
  }
  if (onStart !== null) {
    return <StartFilters />;
  }
  return <BuilderTicketList />;
};

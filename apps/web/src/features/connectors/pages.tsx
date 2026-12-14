import { pageOf, parsedPageOf } from '@/lib/pages/page';
import { idRouteSchema } from '@/lib/pages/route-params';
import { FirstConnectorRedirect } from './components/FirstConnectorRedirect';
import { ConnectorsPage } from './ConnectorsPage';
import { CONNECTOR_ROUTE, CONNECTORS_PATH } from '@/lib/pages/paths/connectors';

// Settings › Connectors: it goes to the first connector that blocks runs, else the first.
export const CONNECTORS_PAGE = pageOf(
  { path: CONNECTORS_PATH, place: 'settings', section: 'settings.connectors' },
  () => <FirstConnectorRedirect />,
);

// A connector chosen on Connectors, in the URL, configured beside the others: the same
// page for each, so that the main pane keeps its scroll.
export const CONNECTOR_PAGE = parsedPageOf(
  { path: CONNECTOR_ROUTE, place: 'settings' },
  idRouteSchema,
  ({ id }) => <ConnectorsPage id={id} />,
);

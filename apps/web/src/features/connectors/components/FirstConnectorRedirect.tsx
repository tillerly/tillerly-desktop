import { Navigate } from 'react-router';
import { ConnectorsPage } from '../ConnectorsPage';
import { firstConnectorOf } from '../connector-groups';
import { connectorPath } from '@/lib/pages/paths/connectors';
import { useConnectors } from '../queries';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// Connectors with none in the URL goes to the first that blocks runs, else the first listed,
// `replace`: the one the member came for, and a form that never changes under them. Until
// the connectors are read — or when there is none — the page itself.
export const FirstConnectorRedirect = () => {
  const first = firstConnectorOf(useConnectors().data);
  if (first === null) {
    return <ConnectorsPage id={null} />;
  }
  return <Navigate to={inShownTenant(connectorPath(first.id))} replace />;
};

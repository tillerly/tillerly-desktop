import { Navigate } from 'react-router';
import { useShellAccess } from './access-context';
import { HOME_OF } from './nav';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// The root opens on what the person reaches (D51).
export const HomeRedirect = () => (
  <Navigate to={inShownTenant(HOME_OF[useShellAccess()])} replace />
);

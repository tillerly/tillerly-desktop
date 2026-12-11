import { Navigate } from 'react-router';
import { useShellAccess } from '../shell/access-context';
import { firstSectionOf } from './sections';
import { inShownTenant } from '@/lib/pages/tenant-paths';

// Settings opens on the first section the person reaches (D51).
export const FirstSectionRedirect = () => (
  <Navigate to={inShownTenant(firstSectionOf(useShellAccess()))} replace />
);

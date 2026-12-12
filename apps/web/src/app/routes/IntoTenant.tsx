import { Navigate, useLocation } from 'react-router';
import { defaultTenantOf, NoOrganizationPage, useMe, type KnownAccess } from '@/features/members';
import { SignOutButton } from '@/features/sign-in';
import { tenantPathOf } from '@/lib/pages/tenant-paths';
import { ToControlPanel } from '../shell/ToControlPanel';
import { WhoIsAsking } from '../shell/WhoIsAsking';

// A page asked with no tenant — the root, a link of before or one written by the Runner, the
// pairing's — opens in the person's default tenant (their organization's, else their own), at the
// same page, its query and its hash kept (D174).
// A super admin has none, and goes to the control panel (D116); a person with no tenant at all —
// none ever, D174 — is told so, with the way out.
const ToDefaultTenant = ({ known }: { known: KnownAccess }) => {
  const me = useMe().data;
  const { pathname, search, hash } = useLocation();
  if (known === 'superAdmin') {
    return <ToControlPanel />;
  }
  const tenant = me === undefined ? null : defaultTenantOf(me);
  if (tenant === null) {
    return (
      <NoOrganizationPage>
        <SignOutButton />
      </NoOrganizationPage>
    );
  }
  return <Navigate to={{ pathname: tenantPathOf(tenant.id, pathname), search, hash }} replace />;
};

// A page asked with no tenant, opened in the person's default tenant once who is asking is known
// (D174).
export const IntoTenant = () => (
  <WhoIsAsking>{(known) => <ToDefaultTenant known={known} />}</WhoIsAsking>
);

import { SetMetadata } from '@nestjs/common';
import { ONLINE_ROUTE } from './entitlements.constants';

// A route of the phase 2 (D185), mounted everywhere and refused by OnlineGuard: with a user —
// invitations, an organization's members and teams — to one without the entitlement `online`; with no
// user yet — a registration, a password reset, a sign-in with a password — by an API that has a local
// secret. 403 ONLINE_ENTITLEMENT_REQUIRED, ONLINE_INSTANCE_REQUIRED.
export const Online = () => SetMetadata(ONLINE_ROUTE, true);

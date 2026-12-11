import { ForbiddenError } from '../common/domain-error';
import { ONLINE_ENTITLEMENT_REQUIRED, ONLINE_INSTANCE_REQUIRED } from './entitlements.constants';

// A route of the phase 2 — invitations, an organization's members and teams — asked by a user without
// the entitlement `online`.
export class OnlineEntitlementRequired extends ForbiddenError {
  readonly code = ONLINE_ENTITLEMENT_REQUIRED;

  constructor() {
    super('This is part of Tillerly online, which your account does not have.');
  }
}

// A route of the phase 2 with no user yet — a registration, a password reset, a sign-in with a
// password — asked of the API on a person's machine, which has a local secret.
export class OnlineInstanceRequired extends ForbiddenError {
  readonly code = ONLINE_INSTANCE_REQUIRED;

  constructor() {
    super('This is part of Tillerly online: Tillerly on this machine signs you in by itself.');
  }
}

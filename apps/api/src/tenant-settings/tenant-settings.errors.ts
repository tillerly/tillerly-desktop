import { NotFoundError } from '../common/domain-error';

// A tenant without its row of settings: one made outside the writers that make it with the tenant —
// the platform, the development seed, a person's own tenant, an organization registered.
export class TenantSettingsNotFound extends NotFoundError {
  readonly code = 'TENANT_SETTINGS_NOT_FOUND';

  constructor() {
    super('This tenant has no settings.');
  }
}

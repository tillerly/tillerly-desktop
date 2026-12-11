import { NotFoundError } from '../common/domain-error';
import { TENANT_NOT_FOUND } from './tenants.constants';

// A tenant in the URL the user is no member of, or none: the same answer, so that an id
// reveals nothing (D40).
export class TenantNotFound extends NotFoundError {
  readonly code = TENANT_NOT_FOUND;

  constructor() {
    super('No such tenant of yours.');
  }
}

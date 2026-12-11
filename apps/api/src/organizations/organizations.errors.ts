import { NotFoundError } from '../common/domain-error';

export class OrganizationNotFound extends NotFoundError {
  readonly code = 'ORGANIZATION_NOT_FOUND';

  constructor(id: string) {
    super(`No organization ${id}.`);
  }
}

import { RejectedError } from '../common/domain-error';

export class ReposRootNotAbsolute extends RejectedError {
  readonly code = 'REPOS_ROOT_NOT_ABSOLUTE';

  constructor(root: string) {
    super(`${root} is not a whole path: write the folder from the root, as /Users/you/projects`);
  }
}

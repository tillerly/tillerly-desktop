import { RejectedError } from './domain-error';

// A folder a job names that is not one folder under the root it belongs in (D176): a run's under
// <dataDir>/runs, a plan's under <dataDir>/plans. Its job is refused, and the Runner goes on.
export class FolderNotUnderRoot extends RejectedError {
  readonly code = 'FOLDER_NOT_UNDER_ROOT';

  constructor(name: string, root: string) {
    super(`${JSON.stringify(name)} is not the name of one folder under ${root}: refused`);
  }
}

// A folder that is not the user's alone where it must be (D176): a run's TMPDIR another user of a
// shared `/tmp` made first, or a link. Its session does not start.
export class FolderNotPrivate extends RejectedError {
  readonly code = 'FOLDER_NOT_PRIVATE';

  constructor(path: string) {
    super(`${path} is not a folder of this user's alone: refused`);
  }
}

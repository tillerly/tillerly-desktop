import { VendorError } from '../connectors.errors';
import { NotFoundError, RejectedError } from '../../common/domain-error';

// A code host could not be read. Each code host's adapter has its own.
export abstract class CodeHostError extends VendorError {}

// A code host no plug-in brings an adapter for: a project saved on one that is no longer among them,
// or none at all.
export class CodeHostAdapterMissing extends NotFoundError {
  readonly code = 'CODE_HOST_ADAPTER_MISSING';

  constructor(codeHost: string) {
    super(`No adapter reads the code host "${codeHost}"`);
  }
}

// An import that names no code host, by a member with a credential on none: no vendor is named, since
// none was chosen — any code host's credential opens it.
export class NoCodeHostCredential extends RejectedError {
  readonly code = 'NO_CODE_HOST_CREDENTIAL';

  constructor() {
    super('No code host has a credential: add one to a code host on the Connectors page');
  }
}

// A code host's read of several repositories that answered nothing for one of them: an adapter's
// defect, said as the repository's own failure.
export class CodeHostReadMissing extends CodeHostError {
  readonly code = 'CODE_HOST_READ_MISSING';

  constructor(repo: string) {
    super(`The code host answered nothing for ${repo}`, 502);
  }
}

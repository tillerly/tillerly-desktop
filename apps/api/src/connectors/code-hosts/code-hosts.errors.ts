import { VendorError } from '../connectors.errors';
import { NotFoundError } from '../../common/domain-error';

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

// A code host's read of several repositories that answered nothing for one of them: an adapter's
// defect, said as the repository's own failure.
export class CodeHostReadMissing extends CodeHostError {
  readonly code = 'CODE_HOST_READ_MISSING';

  constructor(repo: string) {
    super(`The code host answered nothing for ${repo}`, 502);
  }
}

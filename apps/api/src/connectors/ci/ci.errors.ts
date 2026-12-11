import { NotFoundError } from '../../common/domain-error';
import { VendorError } from '../connectors.errors';

// A CI provider could not be read. The message names the provider; the code does not.
export class CiError extends VendorError {
  readonly code = 'CI_REQUEST_FAILED';
}

// No CI log reader owns a build link a Fix the build session asked for its logs (D163): a build of a
// provider that reads its logs through its own MCP server, or a link no reader recognises.
export class NoCiLogReader extends NotFoundError {
  readonly code = 'CI_LOG_READER_NOT_FOUND';
  constructor(url: string) {
    super(
      `No CI log reader for the build ${url}: read its logs through its CI's MCP tools instead`,
    );
  }
}

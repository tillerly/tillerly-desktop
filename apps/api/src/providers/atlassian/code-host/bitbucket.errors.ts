import { CodeHostError } from '../../../connectors/code-hosts/code-hosts.errors';

// Bitbucket could not be read. The code names the provider until the error codes are renamed.
export class BitbucketError extends CodeHostError {
  readonly code = 'BITBUCKET_REQUEST_FAILED';
}

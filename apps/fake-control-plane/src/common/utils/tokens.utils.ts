import { randomBytes } from 'node:crypto';
import { TOKEN_BYTES } from '../../identity/identity.constants';

// The secrets the fake issues — a sign-in's token, a Runner's, a pairing's secret, a run's token —:
// random bytes in base64url, as the API's (SecretTokenUtils), never shorter than the protocol reads.
export class TokensUtils {
  issue(): string {
    return randomBytes(TOKEN_BYTES).toString('base64url');
  }
}

import { Injectable } from '@nestjs/common';
import type { AuthHeadersInput } from '../connectors.interface';
import type { AuthScheme } from '../connectors.types';

// The HTTP headers that authenticate a request with a stored credential: Basic is an account's email
// and token, Bearer a token, a key pair its two keys in headers of their own.
const HEADERS: Record<AuthScheme, (input: AuthHeadersInput) => Record<string, string>> = {
  basic: ({ username, secret }) => ({
    Authorization: `Basic ${Buffer.from(`${username ?? ''}:${secret.token ?? ''}`).toString('base64')}`,
  }),
  bearer: ({ secret }) => ({ Authorization: `Bearer ${secret.token ?? ''}` }),
  key_pair: ({ secret }) => ({
    DD_API_KEY: secret.apiKey ?? '',
    DD_APPLICATION_KEY: secret.applicationKey ?? '',
  }),
};

// The headers that authenticate a request with a stored credential, by its scheme (the table
// above): what every client and the MCP probe send.
@Injectable()
export class AuthHeadersUtils {
  build(input: AuthHeadersInput): Record<string, string> {
    return HEADERS[input.scheme](input);
  }
}

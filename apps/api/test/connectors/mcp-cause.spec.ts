import { describe, expect, test } from 'vitest';
import { JsonUtils } from '../../src/common/utils/json.utils';
import { McpCauseUtils } from '../../src/connectors/probes/utils/mcp-cause.utils';

// `McpCauseUtils.vendorWordsOf`: what an MCP server's failure says to a person — its vendor's words,
// never the MCP SDK's transport text, which an alert of Work once read whole.
const causes = new McpCauseUtils(new JsonUtils());

describe('McpCauseUtils.vendorWordsOf', () => {
  test.each([
    {
      answer: 'GitLab’s 401, a message',
      cause: 'Streamable HTTP error: Error POSTing to endpoint: {"message":"401 Unauthorized"}',
      words: '401 Unauthorized',
    },
    {
      answer: 'GitLab’s 403 to a legacy token, OAuth’s error and its description',
      cause:
        'Streamable HTTP error: Error POSTing to endpoint: {"error":"insufficient_scope","error_description":"The request requires higher privileges than provided by the access token.","scope":"mcp"}',
      words:
        'insufficient_scope: The request requires higher privileges than provided by the access token.',
    },
    {
      answer: 'a page that is no JSON',
      cause: 'Streamable HTTP error: Error POSTing to endpoint: Bad Gateway',
      words: 'Bad Gateway',
    },
    {
      answer: 'JSON with none of the fields a vendor writes',
      cause: 'Streamable HTTP error: Error POSTing to endpoint: {"code":7}',
      words: '{"code":7}',
    },
    { answer: 'a failure of the network', cause: 'fetch failed', words: 'fetch failed' },
  ])('Given $answer, when its cause is read, then it says "$words"', ({ cause, words }) => {
    expect(causes.vendorWordsOf(cause)).toBe(words);
  });
});

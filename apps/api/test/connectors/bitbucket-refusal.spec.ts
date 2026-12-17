import { describe, expect, test } from 'vitest';
import { JsonUtils } from '../../src/common/utils/json.utils';
import { BitbucketRefusalUtils } from '../../src/providers/atlassian/code-host/utils/bitbucket-refusal.utils';

// BitbucketRefusalUtils: a missing scope names the required and granted scopes; another refusal
// gives Bitbucket's message; an empty body, HTML or an error without `error` falls back to the
// scopes hint.

const refusals = new BitbucketRefusalUtils(new JsonUtils());

describe('BitbucketRefusalUtils.describe', () => {
  test('Given a missing scope, when described, then it names the required and the granted scopes', () => {
    const body = JSON.stringify({
      type: 'error',
      error: {
        message: 'Your credentials lack one or more required privilege scopes.',
        detail: {
          granted: ['read:repository:bitbucket'],
          required: ['read:pullrequest:bitbucket'],
        },
      },
    });

    expect(refusals.describe(body)).toBe(
      'Your credentials lack one or more required privilege scopes. required scopes: read:pullrequest:bitbucket; granted: read:repository:bitbucket',
    );
  });

  test('Given another refusal, when described, then it gives the message of Bitbucket', () => {
    const body = JSON.stringify({
      type: 'error',
      error: { message: 'Access denied. This workspace allows only some IP addresses.' },
    });

    expect(refusals.describe(body)).toBe(
      'Access denied. This workspace allows only some IP addresses',
    );
  });

  test.each(['', '<html>Forbidden</html>', '{"type":"error"}'])(
    'Given the body %j, when described, then it falls back to the scopes hint',
    (body) => {
      expect(refusals.describe(body)).toBe(
        'the token lacks a read scope for pull requests, repositories or, for a public one, workspaces',
      );
    },
  );
});

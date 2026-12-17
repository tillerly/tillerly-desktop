import { describe, expect, test } from 'vitest';
import { VendorAbsenceUtils } from '../../src/connectors/vendors/utils/vendor-absence.utils';
import { GitHubError } from '../../src/providers/github/code-host/github.errors';
import { GitLabIssuesError } from '../../src/providers/gitlab/tracker/gitlab-issues.errors';

// What a vendor answers 404 for is none, whichever port asked; any other failure is thrown.
const absence = new VendorAbsenceUtils();

describe('VendorAbsenceUtils.noneOrThrow', () => {
  test.each([
    ['a code host', new GitHubError('Not Found', 404)],
    ['a tracker', new GitLabIssuesError('404 Not found', 404)],
  ])('Given a 404 of %s, when it is read, then there is none', (_case, error) => {
    expect(absence.noneOrThrow(error)).toBe(false);
  });

  test.each([
    ['a permission the token lacks', new GitHubError('no', 403)],
    ['a vendor not reached', new GitHubError('not reachable')],
    ['a failure that is no vendor’s', new Error('404')],
  ])('Given %s, when it is read, then it is thrown, never taken for a no', (_case, error) => {
    expect(() => absence.noneOrThrow(error)).toThrow(error);
  });
});

import { Injectable } from '@nestjs/common';
import { raise } from '../../../common/assert';
import { VendorError } from '../../../connectors/connectors.errors';
import { GITLAB_WHOLE_READ_STATUSES } from '../gitlab.constants';
import type { GitLabErrorKind } from '../gitlab.interface';

// The reads GitLab is asked one part after the other — a project's merge requests, a project's issues,
// a group's epics: whose failure a failure is. One rule for every adapter of GitLab's: a part's
// own failure is kept beside the other parts' answers, the whole read's ends it.
@Injectable()
export class GitLabReadsUtils {
  // Whether a failure is the whole read's, never one part's: the token refused, the rate limit
  // reached, or no status at all — GitLab not reached, no usable token, a part named wrongly.
  isWholeRead(failure: unknown): boolean {
    return (
      failure instanceof VendorError &&
      (failure.status === undefined || GITLAB_WHOLE_READ_STATUSES.includes(failure.status))
    );
  }

  // A part's own failure — a 403 or a 404 on it, a query GitLab refused, an answer that does not
  // parse —, as an error; the whole read's is thrown instead.
  ownOrThrow(failure: unknown, kind: GitLabErrorKind): Error {
    const error = failure instanceof Error ? failure : kind.of(String(failure));
    return this.isWholeRead(error) ? raise(error) : error;
  }

  // Every part failed: the read failed, with the first failure. No part asked is no failure.
  assertSomeRead(failures: readonly (Error | null)[]): void {
    const failed = failures.filter((failure) => failure !== null);
    if (failed.length > 0 && failed.length === failures.length) {
      throw failed[0];
    }
  }
}
